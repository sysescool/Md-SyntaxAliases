# joplin-plugin
# Markdown Syntax Aliases

[中文](README.md) | **English**

While you type in Joplin's Markdown editor, aliases are replaced with standard Markdown symbols, so you switch input methods less often. The default profile is Simplified Chinese. You can also mix in other languages, for example `$` as `¥, ￥, €, £`.

Only manual typing is handled, including text committed by an input method. Paste, drag and drop, and autocomplete stay as they are.

## Example

A `》` at the start of a line becomes `>`. Typing `》引用` leaves `>引用` in the note. A book-title mark in the middle of a sentence stays as it is: `《三体》` is still `《三体》`.

On desktop, open the symbol table from **Tools → Md Syntax Aliases → Edit symbol aliases**. On Android, open the note in the Markdown editor and tap the keyboard button on the editor toolbar. Each row shows a syntax symbol on the left. On the right, enter aliases separated by commas. Under Options, **Markdown syntax aliases** only adjusts the replacement delay. A symbol used only by extended syntax follows the switches under **Tools → Options → Markdown**. When every related switch is off, that row cannot be edited.

## Interface language

Menu, dialog, and options text follow the language in Joplin's **Tools → Options → General**. After you restart Joplin, the menu and options use the new language.

Translations live in [src/locales/](src/locales/), one JSON file per language. To correct a language or add another, edit only that file: copy [en_GB.json](src/locales/en_GB.json) and name the copy with Joplin's language id, using an underscore instead of a hyphen, for example `ja_JP.json`. Translate the values. A missing key shows the English text.

Default symbol aliases live in [profiles/](profiles/).

## Documentation

- [Syntax symbols](doc/en/syntax.md)
- [Settings](doc/en/settings.md)
- [Language profiles](doc/en/profiles.md)
- [Editor behavior](doc/en/editor.md)
- [Build and publish](GENERATOR_DOC.md)
