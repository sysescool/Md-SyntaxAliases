import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AliasSettings, defaultSettings, evaluate, normalizeSettings } from '../src/rules';

function typeText(input: string, settings: AliasSettings = defaultSettings): string {
	let doc = '';
	const chars = [...input];
	let index = 0;
	while (index < chars.length) {
		let chunk = chars[index];
		if (chunk === '\u2026' && chars[index + 1] === '\u2026') {
			chunk = '\u2026\u2026';
			index += 2;
		} else {
			index += 1;
		}
		const insertPos = doc.length;
		doc += chunk;
		const replacement = evaluate(doc, insertPos, chunk, settings);
		if (!replacement) continue;
		doc = doc.slice(0, replacement.from) + replacement.insert + doc.slice(replacement.to);
	}
	return doc;
}

const subOn = normalizeSettings({ features: { sub: true } });
const supOn = normalizeSettings({ features: { sup: true } });
const scriptsOn = normalizeSettings({ features: { sub: true, sup: true } });

describe('fullwidth characters in subscripts and superscripts', () => {
	it('converts the reported fullwidth digit subscript when ~sub~ is on', () => {
		assert.equal(typeText('H～2～O', subOn), 'H~2~O');
		assert.equal(typeText('H～２～O', subOn), 'H~２~O');
	});

	it('keeps fullwidth digits when subscript is off', () => {
		assert.equal(typeText('H～２～O'), 'H～２～O');
		assert.equal(typeText('H～2～O'), 'H～2～O');
	});

	it('accepts other fullwidth formula characters in a subscript', () => {
		assert.equal(typeText('～ｎ－１～', subOn), '~ｎ－１~');
		assert.equal(typeText('～（ｎ＋１）～', subOn), '~（ｎ＋１）~');
		assert.equal(typeText('～２．５～', subOn), '~２．５~');
	});

	it('still rejects Chinese or spaces inside the pair', () => {
		assert.equal(typeText('～你好～', subOn), '～你好～');
		assert.equal(typeText('～a b～', subOn), '～a b～');
		assert.equal(typeText('～a　b～', subOn), '～a　b～');
	});

	it('accepts fullwidth digits in superscripts when ^sup^ is on', () => {
		assert.equal(typeText('X＾２＾', supOn), 'X^２^');
		assert.equal(typeText('x……２……', supOn), 'x^２^');
		assert.equal(typeText('X＾２＾', scriptsOn), 'X^２^');
		assert.equal(typeText('X＾２＾'), 'X＾２＾');
	});

	it('does not convert fullwidth scripts inside code', () => {
		assert.equal(typeText('···\nH～２～O\n···', subOn), '```\nH～２～O\n```');
		assert.equal(typeText('`H～２～O`', subOn), '`H～２～O`');
	});
});
