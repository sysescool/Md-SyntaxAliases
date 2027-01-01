[中文](../zh/syntax.md) | **English**

# Syntax symbols

The plugin lists the separators that [Joplin Markdown](https://joplinapp.org/help/apps/markdown/) actually uses. Base syntax is CommonMark, plus the Joplin features that render without a switch: pipe tables, strikethrough, and task lists. Extended syntax is whatever has a switch under **Tools → Options → Markdown**.

A fence language name (`mermaid`, `abc`, `fountain`), the `toc` in a table-of-contents placeholder, and the `x` in a task list are text, not symbols in this table. Soft breaks, Typographer, Linkify, Mermaid, ABC, Fountain, and the audio, video, PDF, and external-embed switches do not add a separator.

The `*`, `[`, `]`, and `:` in an abbreviation `*[HTML]:` are also base syntax, so those rows stay editable.

The symbol on each row of the symbol table is the first column below. The Simplified Chinese defaults are in [profiles/zh-CN.json](../../profiles/zh-CN.json). An empty cell means that symbol has no alias.

When the same alias is written on two rows, the higher row in the table wins.

## Symbols that base syntax already uses

These symbols occur in base syntax. Their fields in the symbol table can always be edited. When an extension uses the same symbol, only that pattern follows the switch.

| Symbol | Simplified Chinese default | Base syntax | Extended syntax | How it is replaced |
| --- | --- | --- | --- | --- |
| `#` | `＃` | Headings | | Start of a line only |
| `>` | `》` | Block quote, autolink closer | | Start of a line for a quote; see below for autolinks |
| `-` | `－` | Bullet list, thematic break, Setext heading, table separator | | Start of a line only |
| `*` | `＊` | Emphasis, strong, lists, thematic break | The `*` in an abbreviation `*[HTML]:` | Anywhere outside code |
| `_` | `＿` | Emphasis, strong, thematic break | Table of contents `[[_toc_]]` | Anywhere outside code |
| `` ` `` | `｀`, `·`, `・` | Inline code, code fence | Diagrams and sheet music are written in fences | See below |
| `~` | `～` | Strikethrough `~~`, tilde fence | Subscript `~sub~`, switch **Enable ~sub~ syntax** | See below |
| `=` | `＝` | Setext heading `===` | Highlight `==text==`, switch **Enable ==mark== syntax** | See below |
| `+` | `＋` | Bullet list | Insert `++text++`, switch **Enable ++insert++ syntax** | See below |
| `\` | `＼` | Escape | | Anywhere outside code |
| `\|` | `｜` | Tables | The multimarkdown table extension still uses this pipe | Anywhere outside code |
| `!` | `！` | Image `![]()` | | Not replaced on its own |
| `[` | `【` | Links, images | Footnotes, abbreviations, table of contents `[toc]` | See below |
| `]` | `】` | Links, images | Footnotes, abbreviations, table of contents | See below |
| `(` | `（` | Link destination | | Replaced only once the link structure is complete |
| `)` | `）` | Link destination | | Replaced only when already inside a link destination |
| `0`–`9` | `０`–`９` | Ordered-list numbers | | Not replaced on their own; wait for the following space |
| `.` | `。`, `．` | Ordered list `1.` | | Only after digits at the start of a line |
| `:` | `：` | Link definition `[text]:`, table alignment | Definition lists need **Enable deflist syntax**. Emoji needs **Enable markdown emoji**. The colon in a footnote or abbreviation definition sits where a link definition's colon sits | See below |
| `<` | (empty) | HTML, autolink | | Once filled in, replaced directly outside code |

`<` is empty by default. After you fill in an alias, it follows the table above. The default alias of `:` is `：`. An autolink also needs the closing `>` turned into a halfwidth character. See below.

## Symbols that occur only in extended syntax

Base syntax does not use these. When every related switch is off, that row in the symbol table cannot be edited, and it shows: "None of the following extensions is enabled: …". Turning any one of them on makes the row editable. Replacement still runs only for the extensions that are on.

| Symbol | Simplified Chinese default | Extended syntax | Switches named in the hint |
| --- | --- | --- | --- |
| `^` | `＾`, `……` | Footnote `[^1]`, `^[note]`; superscript `^2^`; `^^` in the table extension | footnotes, ^sup^ syntax, multimarkdown table extension |
| `$` | `¥`, `￥` | Inline math `$…$`, math block `$$`, table of contents `${toc}` | math expressions, table of contents extension |
| `{` | (empty) | Grouping inside math, `${toc}` | math expressions, table of contents extension |
| `}` | (empty) | Grouping inside math, `${toc}` | math expressions, table of contents extension |

`{` and `}` are empty by default.

Joplin turns math expressions, highlight, footnotes, and the table of contents on by default. Subscript, superscript, definition lists, abbreviations, emoji, insert syntax, and the multimarkdown table extension are off. Chemical formulas go through KaTeX mhchem and do not take a symbol of their own.

## Start of a line

`#`, `>`, and `-` are replaced only at the beginning of a line. Spaces, tabs, the ideographic space `　`, or the same halfwidth symbol already inserted may come before it.

A block quote can contain other block and inline syntax. The start-of-line check first skips `>` quote markers that are already written, so `》 ＃ 标题` becomes `> # 标题`, `》 － 项目` becomes `> - 项目`, and `》 》 嵌套` becomes `> > 嵌套`. Emphasis, ordered lists, task lists, tables, and images inside a quote still follow their own rules. `《三体》` is still `《三体》`.

The ideographic space `　` from a fullwidth Chinese input mode counts as Markdown whitespace. It becomes a halfwidth space when it is line indent, follows a heading or list marker, or follows a table pipe. So `＃　` becomes `# `, and `＃　标题` becomes `# 标题`. `你好　世界` in the middle of a sentence stays as it is.

`+` follows the same rule while **Enable ++insert++ syntax** is off, so `＋ 项目` becomes `+ 项目`. After that switch is on, `+` is replaced anywhere outside code, and `＋＋插入＋＋` becomes `++插入++`.

While **Enable ==mark== syntax** is off, `=` is replaced only when the whole line is equals signs, which is a Setext heading. After that switch is on, `＝` is replaced anywhere outside code, and `＝＝高亮＝＝` becomes `==高亮==`.

`.` is replaced only in an ordered-list position: after leading spaces, tabs, or ideographic spaces are removed, what remains is 1 to 9 digits. After halfwidth digits, `。` or `．` becomes `.` immediately, so `1。 项目` becomes `1. 项目`. Each of `0` through `9` has its own alias row. The defaults are `０` through `９`, and you can add spellings such as `一` and `二`. Those aliases stay until the following space, then the whole marker becomes halfwidth, so `１。　` becomes `1. `, and `１． 项目` becomes `1. 项目`. After `一` is filled in, `一。　` becomes `1. `. `１。` alone stays as it is. `句。` and `价格3。` stay as they are. Chinese numerals of two or more characters, such as `十` and `十一`, are not converted by numeric value into `10` and `11`.

Typing `》引用` leaves `>引用` in the note. `《三体》` is still `《三体》`. `第＃` and `2024－` also stay as they are. An alias of `>` also becomes `>` when it closes an autolink. See below.

## Backtick

`｀` becomes a backtick anywhere, including inside a code block or inline code.

The other characters in the list follow a different rule, so a middle dot inside a person's name is left alone:

- Replaced at the start of a line, after whitespace, or next to a backtick.
- Inside inline code that is already open, typing another one closes it.
- Joplin uses CommonMark fences: three or more backticks on a line are a code block, and the closing line must be at least as long as the opening line. A run of `·` therefore produces `` ``` ``, and typing more still works. A `·` alone on a line inside a code block closes it. A `·` written in the code body stays as it is.
- `迈克尔·乔丹` and `A·B` stay as they are.

A repeated alias on the same row is kept only the first time. Written as `｀, ·, ・, ｀` on the `` ` `` row, the last `｀` is the same character as the first, U+FF40 FULLWIDTH GRAVE ACCENT, so it does not add another spelling. A halfwidth `` ` `` U+0060 is the symbol itself and is ignored too. Other characters that only look like a grave accent must be entered by their real code point, for example `ˋ` U+02CB or `‵` U+2035. `·` is U+00B7 and `・` is U+30FB; they are not the same character as `•` or `∙`. Only `｀` becomes a backtick inside code. Other aliases added later still follow the middle-dot rules above.

## Tilde

Two `～` in a row become `~~`. That is strikethrough, and another one can still grow a tilde fence. A lone `5～10` stays as it is.

After **Enable ~sub~ syntax** is on, a pair with a short formula in the middle, such as `～sub～`, becomes `~sub~`. Fullwidth digits and letters count as a short formula, so `H～２～O` becomes `H~２~O` and the digits stay fullwidth. Chinese or a space in the middle is left alone, so `～你好～` stays as it is. While that switch is off, the subscript pair is left alone.

Once a line already has at least three halfwidth `~` characters, typing another tilde alias does not split the fence.

## Caret

`^` is not part of base syntax. Footnotes, superscript, and the `^^` rowspan of the multimarkdown table extension each have their own replacement, and only an enabled one runs.

With footnotes on:

- `[＾1]` and `【＾1】` become `[^1]`.
- `【……1】` also becomes `[^1]`. The definition line `【……1】：` becomes `[^1]:`.
- `＾[注]` and `＾【注】` become `^[注]`. `……【注】` also becomes `^[注]`.

With superscript on, a pair with a short formula in the middle, such as `X＾2＾`, becomes `X^2^`. Fullwidth digits work too: `X＾２＾` becomes `X^２^`. A lone `……` stays as it is. `x……2……` becomes `x^2^`, and `x……２……` becomes `x^２^`. `他说……然后……` stays as it is. An input method may commit both ellipsis characters at once, or you may type `…` in two steps.

With only footnotes on, `X＾2＾` and `x……2……` stay as they are, and `【……1】` still becomes a footnote. With only superscript on, `[＾1]`, `【……1】`, and `＾[注]` stay as they are.

With the multimarkdown table extension on, two `＾` in a row become `^^`. While it is off, that pair is left alone.

When all three switches are off, `^` cannot be edited in the symbol table. The hint is: "None of the following extensions is enabled: footnotes, ^sup^ syntax, multimarkdown table extension".

## Multi-character aliases

An alias may be one character or several. The default aliases of `^` already include `……`. After `_` is set to `＿, ——`, each `_` corresponds to one whole alias: `＿＿bold＿＿` becomes `__bold__`, `——bold——` becomes `_bold_`, and `————bold————` becomes `__bold__`. `——` is two U+2014 EM DASH characters. A single `—` stays as it is. An input method may commit both dashes at once, or you may type them in two steps.

A multi-character alias follows the same replacement rule as its symbol, outside code. `_` is replaced anywhere outside code, so after `——` is added, `中文——中文` in a sentence also becomes `中文_中文`. Leave `——` off the `_` row if prose dashes should stay.

If a shorter alias is a prefix of a longer one, the longer alias cannot complete once the shorter rule has already applied. For example, if `-` has `—` and `_` has `——`, `——` at the start of a line becomes `--`. In the middle of a sentence `-` is not replaced, so `词——` still becomes `词_`.

## Math and the table of contents

Every alias of `$` uses the same rules. The defaults are `¥` and `￥`.

With math expressions on:

- Replaced at the start of a line, after whitespace, or next to a `$` that is already written. Typing another one makes a math block `$$`.
- Inside an open `$…$`, it closes the math.
- An amount in the middle of a sentence, such as `价格￥100`, stays as it is.

With the table of contents extension on and math expressions off, only `${toc}` becomes the placeholder. A formula such as `￥x￥` stays as it is. When both are on, math and `${toc}` are both replaced.

With math expressions on, `{` and `}` replace aliases inside a formula, so `￥＼ce｛H2O｝￥` becomes `$\ce{H2O}$`. With the table of contents extension on, the braces in `${toc}` are replaced too. When both are off, those two rows cannot be edited. The hint is: "None of the following extensions is enabled: math expressions, table of contents extension".

## Colon

The default alias is `：`. Clearing the row stops replacement of the fullwidth colon.

- In table alignment, `：---`, `---：`, and `：---：` become `:---`, `---:`, and `:---:`. Once the delimiter line already contains `-`, `：` becomes `:` immediately.
- **Tools → Options → Markdown editor → Interactive table editing** may be on or off. Alignment colons are replaced either way. While that switch is on, a fullwidth colon left in the delimiter row keeps the table from parsing, and the interactive cells do not appear.
- A colon typed right after `]` becomes `:`. A link definition, a footnote definition `[^1]:`, and an abbreviation definition all sit in that position.

After **Enable deflist syntax** is on, a `：` at the start of a line becomes `:`, for a definition list. While that switch is off, a colon at the start of a line stays as it is.

After **Enable markdown emoji** is on, a colon is replaced anywhere outside code, so `:smile:` can be typed. `这有一个表情：joy：` therefore becomes `这有一个表情:joy:`. While that switch is off, `：smile：` and `这有一个表情：joy：` in the middle of a sentence stay as they are.

## Links and images

`!`, `[`, `]`, `(`, and `)` wait until the structure is complete. A lone `【注释】`, or `（你好）` in the middle of a sentence, stays as it is.

- `！【` at the start of a line or after whitespace becomes `![`. `注意！【` is left alone.
- `【文字】（` on the same line becomes `[文字](`. Text longer than 200 characters is left alone.
- Once it is already after `[文字](`, `）` becomes `)`.

A task list converts the brackets after the list marker and space: `- 【 】 task` becomes `- [ ] task`, and `- 【x】 task` becomes `- [x] task`. `*` lists, `+` lists, and indented task items are replaced the same way. If bracket pairing first produces `【】`, typing a space or `x` in the middle still converts. A lone `【注释】`, or `- 【文字】`, stays as it is.

With footnotes on, the brackets also work with `^`: `【＾1】` and `【……1】` become `[^1]`, and `＾【注】` and `……【注】` become `^[注]`. `[toc]`, `[[toc]]`, and `[[_toc_]]` use brackets and `_`, which follow base syntax. `${toc}` is described under math and the table of contents.

## Autolinks

A CommonMark autolink is written `<https://www.markdownguide.org>` or `<fake@example.com>`. The text inside the angle brackets must be a URL or an email address. `<` has no default alias. After `＜` is filled in for `<`, `＜` becomes `<` anywhere outside code. When the closer is typed, an alias of `>` becomes `>` if the text inside is already a URL or an email address. The default `》` is enough: `＜https://www.markdownguide.org》` becomes `<https://www.markdownguide.org>`, and `＜fake@example.com》` becomes `<fake@example.com>`. Both `http` and `https` work. Other URLs with a scheme follow the CommonMark autolink rules.

If the inside is not a URL or an email address, as in `＜hello》` or `＜not-a-url》`, the closing `》` stays as it is. A halfwidth `>` is already the end of an autolink and does not need to be replaced. Nothing is replaced inside a code block or inline code.

## Code regions

Nothing inside a code block or inline code is replaced, except the `｀` used to type a backtick. A `·` on a fence's closing line can still close it.
