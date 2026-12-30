'use strict';
const vscode = require('vscode');
const { webPage } = require('./reader');
const id = 'localNotes.htmlReader';
const panels = new WeakMap();
const sessions = new Set();

class Outline {
  changed = new vscode.EventEmitter();
  onDidChange = this.changed.event;
  symbols = [];
  items = [];
  constructor(panel) { this.panel = panel; }
  update(rows, index) {
    if (!Array.isArray(rows) || rows.length > 10000) return;
    const roots = [], items = [], stack = [];
    for (const row of rows) {
      if (!row || typeof row.text !== 'string' || !Number.isInteger(row.level) ||
          row.level < 1 || row.level > 6) return;
      const item = { name:row.text.slice(0,512), kind:vscode.SymbolKind.String,
        detail:'', children:[], level:row.level, index:items.length };
      while (stack.length && stack.at(-1).level >= row.level) stack.pop();
      (stack.at(-1)?.children ?? roots).push(item);
      stack.push(item);
      items.push(item);
    }
    this.items = items;
    this.symbols = roots;
    this.activeSymbol = items[index];
    this.changed.fire();
  }
  select(index) {
    if (!Number.isInteger(index) || this.activeSymbol === this.items[index]) return;
    this.activeSymbol = this.items[index];
    this.changed.fire();
  }
  async revealSymbol(item) {
    if (this.items[item.index] === item)
      await this.panel.webview.postMessage({type:'jump', index:item.index});
  }
}

function activate(context) {
  const subs = context.subscriptions;
  const provider = {
    openCustomDocument(uri) { return {uri, dispose() {}}; },
    async resolveCustomEditor(doc,panel) {
      const uri = doc.uri, w = panel.webview, dir = vscode.Uri.joinPath(uri,'..');
      const model = new Outline(panel);
      panels.set(panel,model);
      let version = 0, timer, closed = false, scroll = 0;
      const session = {panel, uri, render};
      sessions.add(session);
      const watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(dir,'*'));
      const onChange = file => {
        if (file.toString() !== uri.toString()) return;
        clearTimeout(timer);
        timer = setTimeout(render,180);
      };
      const disposables = [watcher,watcher.onDidChange(onChange),watcher.onDidCreate(onChange),
        vscode.workspace.onDidSaveTextDocument(d=>onChange(d.uri)),
        vscode.workspace.onDidGrantWorkspaceTrust(()=>render()), model.changed,
        w.onDidReceiveMessage(m=>{
          if (closed || m?.version !== version) return;
          if (m.type === 'outline') model.update(m.rows,m.index);
          if (m.type === 'active') model.select(m.index);
          if (Number.isFinite(m.scroll)) scroll = m.scroll;
        })];
      panel.onDidDispose(()=>{
        closed = true; ++version; clearTimeout(timer);
        sessions.delete(session);
        disposables.forEach(d=>d.dispose());
      });
      async function render(){
        const v = ++version;
        try {
          const data = await vscode.workspace.fs.readFile(uri);
          if (v !== version || closed) return;
          w.options = {enableScripts:true,enableCommandUris:false,localResourceRoots:[dir]};
          const base = w.asWebviewUri(dir).toString().replace(/\/?$/,'/');
          w.html = webPage(data,base,w.cspSource,v,scroll,vscode.workspace.isTrusted);
        } catch (error) {
          if (v !== version || closed) return;
          model.update([], -1);
          w.html = '<p>无法读取此 HTML 文件，请检查文件是否仍然存在。</p>';
          console.error('HTML Reader',error);
        }
      }
      await render();
    },
    resolveCustomEditorOutline(doc,panel) { return panels.get(panel); }
  };
  try {
    subs.push(vscode.window.registerCustomEditorProvider(id,provider,{
      supportsMultipleEditorsPerDocument:true,webviewOptions:{retainContextWhenHidden:true,enableFindWidget:true}
    }));
  } catch (err) {
    if (!/propos|customEditorOutline/i.test(String(err))) throw err;
    delete provider.resolveCustomEditorOutline;
    subs.push(vscode.window.registerCustomEditorProvider(id,provider));
    vscode.window.showWarningMessage('HTML Reader 已启用阅读模式。原生大纲需要为此扩展启用 customEditorOutline，并完全退出再启动 VS Code。');
  }
  const active = ()=>[...sessions].find(s=>s.panel.active);
  subs.push(vscode.commands.registerCommand('localNotes.reload',()=>active()?.render()),
    vscode.commands.registerCommand('localNotes.source',()=>{
      const s=active();
      if (s) return vscode.commands.executeCommand('vscode.openWith',s.uri,'default',s.panel.viewColumn);
    }));
}
module.exports = {activate, Outline};
