[中文](../zh/settings.md) | **English**

# Settings

The labels in the interface follow the language in Joplin's **Tools → Options → General**. The names below are the English ones.

**Replacement delay (milliseconds)** defaults to 100. The character stays on screen until that time has passed, then it is replaced. If the next character is typed before then, the previous character is replaced immediately. `0` replaces it at the next opportunity.

Symbol aliases are edited only from the menu **Tools → Md Syntax Aliases → Edit symbol aliases**. Each row shows a syntax symbol on the left and comma-separated aliases on the right. After you choose **Default language**, **Fill from selected profile** overwrites the table, including rows you have already changed, with that language's default symbols. Nothing is written back until you click **Save**. For example:

```text
$    ¥, ￥
#    ＃
`    ｀, ·, ・
```

A Chinese comma `，` separates entries the same way an English comma does. Spaces are removed. Written as `¥, ￥, €, £`, all four characters follow the rules for `$`. See [Syntax symbols](syntax.md).

An entry that is the same character as the symbol is ignored. Writing another `$` on the `$` row has no effect.

When the same character is entered on two rows, the higher row in the table wins.

Clearing a row stops replacement for that symbol. The other rows keep working.

## Switching the default profile

**Default language** sits in the symbol table and lists the languages already registered under `profiles/`. Right now that is only 中文（简体）.

Changing the dropdown alone leaves the list below as it is. After **Fill from selected profile**, the selected language's default symbols overwrite every row, including rows edited by hand.

To mix another language into the Chinese defaults, switch to Simplified Chinese or leave it selected, then append to the field. For example, change `$` to `¥, ￥, €, £`.

## Former switches

The grouped switches and the extra-mapping field have been removed. Every rule is on. To stop one symbol, clear that row.

An old extra mapping written as "original character, space, new character" is now the original character entered on the target symbol's row. For example, `※ *` is now `＊, ※` on the `*` row.
