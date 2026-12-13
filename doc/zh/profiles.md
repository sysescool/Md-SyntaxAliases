**中文** | [English](../en/profiles.md)

# 语言默认档

默认档放在 [profiles/](../../profiles/)。每种语言一个 JSON 文件。仓库里目前只有简体中文，其他语言留给使用这种语言的人补充。

这里是符号别名。菜单和对话框的译文在 [src/locales/](../../src/locales/)。

## 文件

[profiles/zh-CN.json](../../profiles/zh-CN.json)：

```json
{
  "id": "zh-CN",
  "name": "中文（简体）",
  "aliases": {
    "$": ["¥", "￥"],
    "#": ["＃"],
    "^": ["＾", "……"],
    ".": ["。"]
  }
}
```

- `id`：语言标识，用 BCP 47，例如 `zh-CN`、`ja`。它是设置里下拉框的值。
- `name`：下拉框里给人看的名字。
- `aliases`：键是语法符号，值是这个语言建议的别名。没写到的符号当作空列表。

每个别名是一个字符。唯一的例外是上标用的 `……`，它写在 `^` 下面，只在「启用 ^sup^ 语法」打开时换成 `^`。不要把符号本身写进自己的列表。同一种写法如果出现在两个符号下，符号表靠上的符号生效，顺序定义在 [src/symbols.ts](../../src/symbols.ts)。

空数组表示这个语言不为该符号提供别名。用户仍然可以在设置里自己填。

## 增加一种语言

1. 复制 `profiles/zh-CN.json`，改成新的文件名，例如 `profiles/ja.json`。
2. 改 `id`、`name`，并按这种语言的输入习惯填写 `aliases`。不确定的符号保持 `[]`。
3. 在 [src/profileRegistry.ts](../../src/profileRegistry.ts) 导入这个文件，追加到 `languageProfiles` 末尾。
4. 运行 `npm test`。

注册之后，符号表里的「默认档语言」会出现新的名字。用户选中它，再点「填入所选默认档」，下面的输入框才会换成这份默认档。
