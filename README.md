# HTML Reading Outline

为本地 HTML 笔记提供只读阅读器。VS Code 原生 Outline（大纲）、面包屑和转到符号使用页面内的可见 H1–H6 标题。通过 Outline 点击章节时，阅读器定位并短暂标记该章节。相同标题按位置区分，不要求 id。

## 安装

[下载 HTML Reading Outline v1.0.0](https://github.com/good-baby/HTML-Reading-Outline/raw/refs/heads/main/HTML-Reading-Outline.vsix)，在 VS Code 扩展面板的更多操作菜单中选择 Install from VSIX。

需要在 Preferences: Configure Runtime Arguments 中配置以下字段。已有数组时追加本插件 ID 即可。

```json
"enable-proposed-api": ["local-notes.html-reading-outline"]
```

## 使用

- 已测试版本为 VS Code 桌面版 1.151.1。安装 VSIX 后，在“配置运行时参数”打开的 argv.json 中，将 local-notes.html-reading-outline 加入 enable-proposed-api 数组。只为本扩展启用。完全退出 VS Code，再启动。
- 在设置 workbench.editorAssociations 里将 `*.html` 的值设为 localNotes.htmlReader。也可以右键文件，选 Open With → HTML Reader · 原生大纲。
- 右上角的代码图标打开源码，刷新图标重载页面。通过“重新打开方式”可以切回内置浏览器。原生大纲的“跟随光标”控制滚动跟随。若隐藏了字符串类型，请在大纲中启用 Strings。
- 插件不会改写原文件。UTF-8 单文件笔记效果最佳。页面在隔离框架内显示，仅信任工作区中的内联脚本可执行。外部脚本、联网请求、跨目录资源及依赖浏览器权限的交互可能受限，需要时切回内置浏览器。无可见标题的网页不会自动生成章节。
- 使用实验接口 customEditorOutline。若未来版本移除此接口，需更新扩展。启动时缺少授权会降级为普通阅读模式。
- 恢复：将 `*.html` 的值改回 workbench.editor.browser，从 argv.json 的 enable-proposed-api 中移除此扩展 ID，卸载 HTML Reading Outline，然后完整重启。其他扩展的授权请保留。

## 文件

extension.js 管理编辑器、层级标题和文件刷新。reader.js 管理隔离页面和导航。无 npm 依赖，无遥测。

