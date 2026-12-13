import * as assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { describe, it } from 'node:test';
import { renderAliasDialog } from '../src/aliasDialog';
import { activateLocale, catalogFromJson, installCatalogs, localeIdFromFilename, resolveLocale, translate } from '../src/i18n';
import { syntaxSymbols } from '../src/symbols';

function readLocaleDir(dir: string): Record<string, Record<string, string>> {
	const catalogs: Record<string, Record<string, string>> = {};
	for (const name of fs.readdirSync(dir)) {
		const id = localeIdFromFilename(name);
		if (!id) continue;
		catalogs[id] = catalogFromJson(JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')));
	}
	return catalogs;
}

const srcDir = path.join(__dirname, '../src');
const shipped = readLocaleDir(path.join(srcDir, 'locales'));

describe('interface language', () => {
	it('uses the English file as the key list', () => {
		const english = Object.keys(shipped.en_GB).sort();
		const chinese = Object.keys(shipped.zh_CN).sort();
		assert.ok(english.length > 0);
		assert.deepEqual(chinese, english);
		for (const [id, catalog] of Object.entries(shipped)) {
			for (const key of Object.keys(catalog)) {
				assert.ok(shipped.en_GB[key], `${id} has unknown key ${key}`);
				assert.ok(catalog[key].trim(), `${id} ${key}`);
			}
		}
		for (const spec of syntaxSymbols) {
			assert.ok(shipped.en_GB[`symbol.${spec.id}.title`]);
			assert.ok(shipped.en_GB[`symbol.${spec.id}.description`]);
		}
	});

	it('keeps every t() call in the English file', () => {
		const keys = new Set<string>();
		for (const name of fs.readdirSync(srcDir)) {
			if (!name.endsWith('.ts') || name.endsWith('.test.ts')) continue;
			const text = fs.readFileSync(path.join(srcDir, name), 'utf8');
			for (const match of text.matchAll(/\bt\(\s*['"]([^'"]+)['"]/g)) keys.add(match[1]);
		}
		assert.ok(keys.size > 0);
		for (const key of keys) assert.ok(shipped.en_GB[key], key);
	});

	it('maps a Joplin locale id onto one shipped file', () => {
		const available = ['en_GB', 'zh_CN'];
		assert.equal(resolveLocale('zh_CN', available), 'zh_CN');
		assert.equal(resolveLocale('zh-CN', available), 'zh_CN');
		assert.equal(resolveLocale('zh_TW', available), 'zh_CN');
		assert.equal(resolveLocale('en_US', available), 'en_GB');
		assert.equal(resolveLocale('en_GB', available), 'en_GB');
		assert.equal(resolveLocale('ja_JP', available), 'en_GB');
		assert.equal(resolveLocale('', available), 'en_GB');
		assert.equal(resolveLocale('zh_TW', ['en_GB', 'zh_CN', 'zh_TW']), 'zh_TW');
		assert.equal(resolveLocale('en_AU', ['en_GB', 'en_US']), 'en_GB');
		assert.equal(localeIdFromFilename('ja_JP.json'), 'ja_JP');
		assert.equal(localeIdFromFilename('zh-CN.json'), 'zh_CN');
		assert.equal(localeIdFromFilename('notes.json'), null);
	});

	it('shows a partial translation and fills the gaps from English', () => {
		const catalogs = {
			en_GB: catalogFromJson({
				_comment: 'ignored',
				'menu.title': 'Md Syntax Aliases',
				'dialog.save': 'Save',
			}),
			ja_JP: catalogFromJson({
				'menu.title': '記号エイリアス',
				'dialog.save': '',
			}),
		};
		assert.equal(translate('ja_JP', 'menu.title', catalogs), '記号エイリアス');
		assert.equal(translate('ja-JP', 'dialog.save', catalogs), 'Save');
		assert.equal(translate('fr_FR', 'menu.title', catalogs), 'Md Syntax Aliases');
		assert.equal(translate('fr_FR', 'missing', catalogs), 'missing');
	});

	it('renders the symbol table in the Joplin language', () => {
		installCatalogs(shipped);
		activateLocale('zh_CN');
		const zh = renderAliasDialog({
			profileId: 'zh-CN',
			profiles: [{ id: 'zh-CN', name: '中文（简体）' }],
			aliases: {},
		});
		assert.match(zh, /默认档语言/);
		assert.match(zh, />标题</);
		assert.match(zh, /符号/);
		activateLocale('en_US');
		const en = renderAliasDialog({
			profileId: 'zh-CN',
			profiles: [{ id: 'zh-CN', name: '中文（简体）' }],
			aliases: {},
		});
		assert.match(en, /Default language/);
		assert.match(en, />Heading</);
		assert.match(en, /中文（简体）/);
	});
});
