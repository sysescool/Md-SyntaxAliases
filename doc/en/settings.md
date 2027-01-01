[中文](../zh/settings.md) | **English**

# Settings

The labels in the interface follow the language in Joplin's **Tools → Options → General**. The names below are the English ones.

**Replacement delay (milliseconds)** defaults to 100. The character stays on screen until that time has passed, then it is replaced. If the next character is typed before then, the previous character is replaced immediately. `0` replaces it at the next opportunity.

On desktop, symbol aliases are edited from the menu **Tools → Md Syntax Aliases → Edit symbol aliases**. On Android, open the note in the Markdown editor and tap the keyboard button on the editor toolbar. Each row shows a syntax symbol on the left and comma-separated aliases on the right. After you choose **Default language**, **Fill from selected profile** overwrites the table, including rows you have already changed, with that language's default symbols. Nothing is written back until you click **Save**. For example:

```text
$    ¥, ￥
#    ＃
1    １, 一
`    ｀, ·, ・
```

A Chinese comma `，` separates entries the same way an English comma does. Spaces are removed. Written as `¥, ￥, €, £`, all four characters follow the rules for `$`. See [Syntax symbols](syntax.md).

An alias may be one character or several. For example, `_` can be written `＿, ——`. `——` is two dashes, and it becomes one `_` only after both characters are typed.

An entry that is the same character as the symbol is ignored. Writing another `$` on the `$` row has no effect. A repeated alias on the same row is kept only the first time. Written as `｀, ·, ・, ｀` on the backtick row, the last `｀` is the same as the first and does not add another spelling. Characters that only look alike must be entered separately when their code points differ.

When the same character is entered on two rows, the higher row in the table wins.

Clearing a row stops replacement for that symbol. The other rows keep working. A row that cannot be edited cannot be cleared. Its aliases stay, and they are used again after one of its extensions is turned on.

## Extended syntax

The switches under **Tools → Options → Markdown** decide which of these replacements run. Which symbol follows which switch is in [Syntax symbols](syntax.md).

A symbol that base syntax also uses can always be edited. The extended pattern waits until its switch is on. For example, strikethrough and tilde fences for `~` always run, and subscript waits for **Enable ~sub~ syntax**. A Setext heading for `=` always runs, and highlight waits for **Enable ==mark== syntax**. A bullet at the start of a line for `+` always runs, and `++insert++` waits for **Enable ++insert++ syntax**. The default alias of `:` is `：`. Table alignment and a colon after `]` become a halfwidth `:`. Definition lists and emoji still wait for their own switches. After **Enable markdown emoji** is on, `这有一个表情：joy：` becomes `这有一个表情:joy:`. Alignment colons are replaced whether **Markdown editor: Interactive table editing** is on or off.

A symbol that occurs only in extended syntax cannot be edited when every related switch is off. The row then shows "None of the following extensions is enabled: …". Turning any one of them on makes the row editable. Replacement still runs only for the extensions that are on.

- `^` follows footnotes, ^sup^ syntax, and the multimarkdown table extension. With only footnotes on, `[＾1]` and `＾[注]` become footnotes, while `X＾2＾` and `x……2……` stay as they are. With only superscript on, it is the other way around.
- `$`, `{`, and `}` follow math expressions and the table of contents extension.

After you change a Markdown option, the next characters you type in the editor follow the new switches.

## Switching the default profile

**Default language** sits in the symbol table and lists the languages already registered under `profiles/`. Right now that is only 中文（简体）.

Changing the dropdown alone leaves the list below as it is. After **Fill from selected profile**, the selected language's default symbols overwrite every row, including rows edited by hand.

To mix another language into the Chinese defaults, switch to Simplified Chinese or leave it selected, then append to the field. For example, change `$` to `¥, ￥, €, £`.

## Former switches

The grouped switches and the extra-mapping field have been removed. To stop one symbol that can always be edited, clear that row. A symbol used only by extended syntax follows Joplin's Markdown switches.

An old extra mapping written as "original character, space, new character" is now the original character entered on the target symbol's row. For example, `※ *` is now `＊, ※` on the `*` row.
