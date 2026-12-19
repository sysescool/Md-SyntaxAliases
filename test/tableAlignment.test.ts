import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { defaultTableEditing, normalizeTableEditing, tableEditingSettingKey } from '../src/markdownFeatures';
import { AliasSettings, defaultSettings, evaluate, normalizeSettings } from '../src/rules';

function typeText(input: string, settings: AliasSettings = defaultSettings): string {
	let doc = '';
	for (const chunk of [...input]) {
		const insertPos = doc.length;
		doc += chunk;
		const replacement = evaluate(doc, insertPos, chunk, settings);
		if (!replacement) continue;
		doc = doc.slice(0, replacement.from) + replacement.insert + doc.slice(replacement.to);
	}
	return doc;
}

function withTableEditing(tableEditing: boolean, base: AliasSettings = defaultSettings): AliasSettings {
	return normalizeSettings({
		aliases: base.aliases,
		delayMs: base.delayMs,
		features: base.features,
		tableEditing,
	});
}

const issueTable = [
	'| AAAAAAAAAAAAAAAA | BBBBBBBBBBBBB | CCCCCCCCCCCCC |',
	'| -----------------------------： | ：--------------------- | --------------------------- |',
].join('\n');

const issueTableFixed = [
	'| AAAAAAAAAAAAAAAA | BBBBBBBBBBBBB | CCCCCCCCCCCCC |',
	'| -----------------------------: | :--------------------- | --------------------------- |',
].join('\n');

describe('table alignment colons', () => {
	it('reads Joplin interactive table editing, which defaults to on', () => {
		assert.equal(tableEditingSettingKey, 'editor.tableEditing');
		assert.equal(defaultTableEditing, true);
		assert.equal(defaultSettings.tableEditing, true);
		assert.equal(normalizeTableEditing(undefined), true);
		assert.equal(normalizeTableEditing(false), false);
		assert.equal(normalizeSettings({ aliases: defaultSettings.aliases, tableEditing: false }).tableEditing, false);
	});

	it('converts the reported fullwidth alignment row with default aliases', () => {
		assert.equal(typeText(issueTable), issueTableFixed);
	});

	it('converts alignment whether interactive table editing is on or off', () => {
		assert.equal(typeText(issueTable, withTableEditing(true)), issueTableFixed);
		assert.equal(typeText(issueTable, withTableEditing(false)), issueTableFixed);
		assert.equal(typeText('｜ ：--- ｜ ：---： ｜ ---： ｜', withTableEditing(true)), '| :--- | :---: | ---: |');
		assert.equal(typeText('｜ ：--- ｜ ：---： ｜ ---： ｜', withTableEditing(false)), '| :--- | :---: | ---: |');
	});

	it('converts a left colon as soon as the delimiter row already has a dash', () => {
		assert.equal(typeText('| --- | ：--- |'), '| --- | :--- |');
		assert.equal(typeText('|---|:---|'), '|---|:---|');
		assert.equal(typeText('| ---： |'), '| ---: |');
		assert.equal(typeText('| ：---： |'), '| :---: |');
	});

	it('still converts a leading alignment colon when the following dash is typed', () => {
		assert.equal(typeText('| ：--- |'), '| :--- |');
	});

	it('leaves a colon in a header or body cell', () => {
		assert.equal(typeText('| 价格：100 | 数量 |'), '| 价格：100 | 数量 |');
		assert.equal(typeText('| A |\n| --- |\n| 时间：今天 |'), '| A |\n| --- |\n| 时间：今天 |');
	});

	it('leaves prose colons and a cleared colon alias unchanged', () => {
		assert.equal(typeText('他说：你好'), '他说：你好');
		const cleared = normalizeSettings({
			aliases: { ...defaultSettings.aliases, ':': [] },
			tableEditing: true,
		});
		assert.equal(typeText(issueTable, cleared), issueTable);
	});

	it('does not convert alignment colons inside code', () => {
		assert.equal(typeText('···\n| ---： | ：--- |\n···'), '```\n| ---： | ：--- |\n```');
		assert.equal(typeText('`| ---： |`'), '`| ---： |`');
	});
});
