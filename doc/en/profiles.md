[中文](../zh/profiles.md) | **English**

# Language profiles

Profiles live in [profiles/](../../profiles/). Each language is one JSON file. The repository currently ships Simplified Chinese. Other languages are left for people who type in those languages.

This folder is symbol aliases. Translations for the menu and dialogs live in [src/locales/](../../src/locales/).

## File

[profiles/zh-CN.json](../../profiles/zh-CN.json):

```json
{
  "id": "zh-CN",
  "name": "中文（简体）",
  "aliases": {
    "$": ["¥", "￥"],
    "#": ["＃"],
    "^": ["＾", "……"],
    "1": ["１"],
    ".": ["。", "．"]
  }
}
```

- `id`: the language id, in BCP 47, for example `zh-CN` or `ja`. This is the value stored for the dropdown.
- `name`: the name shown in the dropdown.
- `aliases`: keys are syntax symbols, values are the aliases this language suggests. A symbol that is omitted is an empty list.

Each alias is usually one character, and it may also be several. The default profile writes `……` under `^`. With footnotes on, `【……1】` becomes `[^1]`. With superscript on, `x……2……` becomes `x^2^`. A user can also fill in a two-character alias such as `——`. Do not put a symbol into its own list. If the same spelling appears under two symbols, the symbol higher in the table wins. That order is defined in [src/symbols.ts](../../src/symbols.ts).

An empty array means this language suggests no alias for that symbol. The user can still fill one in. In Simplified Chinese, the default alias of `:` is `：`, for table alignment.

## Adding a language

1. Copy `profiles/zh-CN.json` and rename it, for example to `profiles/ja.json`.
2. Change `id` and `name`, and fill `aliases` for how that language is typed. Leave a symbol as `[]` when you are not sure.
3. Import the file in [src/profileRegistry.ts](../../src/profileRegistry.ts) and append it to the end of `languageProfiles`.
4. Run `npm test`.

Once it is registered, the new name appears under **Default language** in the symbol table. The fields below change to that profile only after the user selects it and clicks **Fill from selected profile**.
