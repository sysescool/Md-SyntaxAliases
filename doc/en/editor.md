[中文](../zh/editor.md) | **English**

# Editor behavior

The plugin handles only characters typed by hand in the Markdown editor, including text committed by an input method. Paste, drag and drop, and autocomplete stay as they are.

A typed character stays on screen first. It is replaced when **Replacement delay (milliseconds)** elapses. The default is 100 milliseconds. If another character is typed during that time, the previous one is replaced immediately, and the timer starts again for the new character. An input-method candidate starts the timer only after the commit lands in the document. Nothing is replaced while the candidate window is still open. A character that was already committed is replaced first if the next composition catches it.

When Joplin's bracket pairing is on, typing `（` immediately becomes `（）`. The plugin treats that pair as one link opener: `「标题」（）` becomes `[标题]()`, and the cursor stays between the parentheses so the address can be typed next. `（）` in the middle of a sentence does not become a link.

A commit of several characters at once is converted only when that text is exactly a multi-character alias. The ellipsis `……` is still recognized by the rules for `^`. After `_` is set to `——`, an input method that commits both dashes at once turns them into `_`. Other committed words stay as they are. The ideographic space `　` becomes a halfwidth space in a Markdown syntax position. After a fullwidth ordered-list marker, `１。　` becomes `1. ` when that space is typed. See [Syntax symbols](syntax.md). That page also lists which replacements follow the switches under **Tools → Options → Markdown**.

This version runs in the CodeMirror 6 Markdown editor on Joplin 3.7 and later. The rich-text editor and the legacy Markdown editor do not replace text.

## Undo

Each replacement is its own step in the edit history. Windows and Linux use Ctrl. macOS uses Cmd.

- Ctrl+Z right away restores the characters from before the conversion. For example `>` goes back to `》`, and `[文字](` goes back to `【文字】（`.
- Ctrl+Z again continues back through the ordinary edit history.
- If more characters were typed after the conversion, Ctrl+Z undoes those characters first. Ctrl+Alt+Z reverts only the latest replacement. If that stretch of text has already been edited, nothing happens.

**Undo last replacement** is in the menu **Tools → Md Syntax Aliases** and in the command palette. The default shortcut is Ctrl+Alt+Z on Windows and Linux, and Cmd+Option+Z on macOS. Change it under **Tools → Options → Keyboard Shortcuts**.
