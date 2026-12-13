[中文](../zh/syntax.md) | **English**

# Syntax symbols

The plugin lists the separators that [Joplin Markdown](https://joplinapp.org/help/apps/markdown/) actually uses. A fence language name (`mermaid`, `abc`), the `toc` in a table-of-contents placeholder, and the `x` in a task list are text, not symbols in this table.

The symbol on each row of the symbol table is the first column below. The Simplified Chinese defaults are in [profiles/zh-CN.json](../../profiles/zh-CN.json). An empty cell means that symbol has no alias.

When the same alias is written on two rows, the higher row in the table wins.

## Table

| Symbol | Simplified Chinese default | Used for | How it is replaced |
| --- | --- | --- | --- |
| `#` | `＃` | Headings | Start of a line only |
| `>` | `》` | Block quote | Start of a line only |
| `-` | `－` | Bullet list, thematic break, table separator | Start of a line only |
| `*` | `＊` | Emphasis, strong, lists, thematic break | Anywhere outside code |
| `_` | `＿` | Emphasis, strong, thematic break | Anywhere outside code |
| `` ` `` | `｀`, `·`, `・` | Inline code, code fence | See below |
| `~` | `～` | Strikethrough `~~`, subscript `~sub~`, tilde fence | See below |
| `^` | `＾`, `……` | Superscript `^2^`, footnotes | See below |
| `=` | `＝` | Highlight `==text==` | Anywhere outside code |
| `+` | `＋` | Insert `++text++`, bullet list | Anywhere outside code |
| `\` | `＼` | Escape | Anywhere outside code |
| `$` | `¥`, `￥` | Inline math `$…$`, math block `$$`, `${toc}` | See below |
| `\|` | `｜` | Tables | Anywhere outside code |
| `!` | `！` | Image `![]()` | Not replaced on its own |
| `[` | `【` | Links, images, footnotes, table of contents | Not replaced on its own |
| `]` | `】` | Links, images, footnotes, table of contents | Not replaced on its own |
| `(` | `（` | Link destination | Replaced only once the link structure is complete |
| `)` | `）` | Link destination | Replaced only when already inside a link destination |
| `.` | `。` | Ordered list `1.` | Only after digits at the start of a line |
| `:` | (empty) | Definition list, footnote, abbreviation, `:emoji:`, table alignment | Once filled in, replaced directly outside code |
| `{` | (empty) | `${toc}` | Once filled in, replaced directly outside code |
| `}` | (empty) | `${toc}` | Once filled in, replaced directly outside code |
| `<` | (empty) | HTML | Once filled in, replaced directly outside code |

Highlight, footnotes, the table of contents, and KaTeX are on in Joplin by default. Subscript, superscript, definition lists, abbreviations, emoji, and insert syntax can be turned on in Joplin's Markdown settings. Chemical formulas go through KaTeX mhchem. Diagrams and sheet music are written in code fences, so they do not take new symbols.

`:`, `{`, `}`, and `<` are empty by default. After you fill in an alias, it is replaced with the symbol anywhere outside code.

## Start of a line

`#`, `>`, and `-` are replaced only at the beginning of a line. Spaces, tabs, or the same halfwidth symbol already inserted may come before it.

`.` is replaced only in an ordered-list position: after leading spaces or tabs are removed, what remains is 1 to 9 digits. So `1。 项目` becomes `1. 项目`. `句。` and `价格3。` stay as they are.

Typing `》引用` leaves `>引用` in the note. `《三体》` is still `《三体》`. `第＃` and `2024－` also stay as they are.

## Backtick

`｀` becomes a backtick anywhere, including inside a code block or inline code.

The other characters in the list follow a different rule, so a middle dot inside a person's name is left alone:

- Replaced at the start of a line, after whitespace, or next to a backtick.
- Inside inline code that is already open, typing another one closes it.
- Joplin uses CommonMark fences: three or more backticks on a line are a code block, and the closing line must be at least as long as the opening line. A run of `·` therefore produces `` ``` ``, and typing more still works. A `·` alone on a line inside a code block closes it. A `·` written in the code body stays as it is.
- `迈克尔·乔丹` and `A·B` stay as they are.

## Tilde

Two `～` in a row become `~~`. A lone `5～10` stays as it is. A pair with a short formula in the middle, such as `～sub～`, becomes `~sub~`. Chinese or a space in the middle is left alone, so `～你好～` stays as it is.

Once a line already has at least three halfwidth `~` characters, typing another tilde alias does not split the fence.

## Superscript

`＾` becomes `^` anywhere outside code.

A lone `……` stays as it is. A pair with a short formula in the middle, such as `x……2……`, becomes `x^2^`. `他说……然后……` stays as it is. An input method may commit both ellipsis characters at once, or you may type `…` in two steps.

Every other alias is a single character.

## Math

Every alias of `$` uses the same rules. The defaults are `¥` and `￥`. After you add `€`, `€` follows these rules too:

- Replaced at the start of a line, after whitespace, or next to a `$` that is already written. Typing another one makes a math block `$$`.
- Inside an open `$…$`, it closes the math.
- An amount in the middle of a sentence, such as `价格￥100`, stays as it is.

## Links and images

These five symbols wait until the structure is complete. A lone `【注释】`, or `（你好）` in the middle of a sentence, stays as it is.

- `！【` at the start of a line or after whitespace becomes `![`. `注意！【` is left alone.
- `【文字】（` on the same line becomes `[文字](`. Text longer than 200 characters is left alone.
- Once it is already after `[文字](`, `）` becomes `)`.

## Code regions

Nothing inside a code block or inline code is replaced, except the `｀` used to type a backtick. A `·` on a fence's closing line can still close it.
