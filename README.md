# joplin-plugin
# Markdown Syntax Aliases

**中文** | [English](README.en.md)

在 Joplin 的 Markdown 编辑器里手打时，把别名换成标准 Markdown 符号，少切一次输入法。默认档是简体中文，也可以按自己的习惯混填别的语言，例如 `$` 写成 `¥, ￥, €, £`。

只处理手动键入（含输入法提交）。粘贴、拖放和自动补全保持原样。

## 例子

行首的 `》` 会变成 `>`。所以打出 `》引用` 时，笔记里是 `>引用`。句中的书名号保持原样：`《三体》` 仍是 `《三体》`。

在桌面版从菜单「工具 → Md 符号别名 → 编辑符号别名」打开符号表。在 Android 上，打开笔记的 Markdown 编辑器，点工具栏上的键盘按钮。每一行左边是语法符号，右边填写用逗号分隔的别名。选项里的「Markdown 语法别名」只调整替换延迟。只用在扩展语法里的符号跟着「工具 → 选项 → Markdown」的开关；相关开关都关着时，那一行不能编辑。

## 界面语言

菜单、对话框和选项里的文字跟随 Joplin「工具 → 选项 → 常规」的语言。重启 Joplin 后，菜单和选项换成新语言。

译文在 [src/locales/](src/locales/)，一种语言一个 JSON。纠正某一种语言，或另补一种语言，只改那一个文件：复制 [en_GB.json](src/locales/en_GB.json)，文件名用 Joplin 的语言 id，连字符写成下划线，例如 `ja_JP.json`。只翻译右边的文字。没写的键会显示英文。

符号的默认别名在 [profiles/](profiles/)。

## 文档

- [语法符号](doc/zh/syntax.md)
- [设置](doc/zh/settings.md)
- [语言默认档](doc/zh/profiles.md)
- [编辑器行为](doc/zh/editor.md)
- [构建和发布](GENERATOR_DOC.md)
