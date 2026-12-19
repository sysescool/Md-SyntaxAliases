import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AliasSettings, defaultSettings, evaluate, normalizeSettings } from '../src/rules';

function typeText(input: string, settings: AliasSettings = defaultSettings, groupEllipsis = true): string {
	let doc = '';
	const chars = [...input];
	let index = 0;
	while (index < chars.length) {
		let chunk = chars[index];
		if (groupEllipsis && chunk === '\u2026' && chars[index + 1] === '\u2026') {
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

const footnoteOff = normalizeSettings({ features: { footnote: false } });
const supOnly = normalizeSettings({ features: { footnote: false, sup: true } });
const bothOn = normalizeSettings({ features: { footnote: true, sup: true } });

describe('footnote syntax with Chinese aliases', () => {
	it('converts the reported ellipsis footnote reference and definition', () => {
		assert.equal(typeText('脚注【……1】\n【……1】：'), '脚注[^1]\n[^1]:');
		assert.equal(typeText('脚注【……1】\n【……1】： abc'), '脚注[^1]\n[^1]: abc');
	});

	it('still converts caret aliases used in footnotes', () => {
		assert.equal(typeText('脚注【＾1】\n【＾1】：'), '脚注[^1]\n[^1]:');
		assert.equal(typeText('[……1]'), '[^1]');
		assert.equal(typeText('【……longnote】'), '[^longnote]');
	});

	it('converts an inline footnote that starts with an ellipsis pair', () => {
		assert.equal(typeText('行内注。……【写在句子里】'), '行内注。^[写在句子里]');
		assert.equal(typeText('……[注]'), '^[注]');
	});

	it('accepts an ellipsis typed as two separate … characters', () => {
		assert.equal(typeText('【……1】', defaultSettings, false), '[^1]');
		assert.equal(typeText('……【注】', defaultSettings, false), '^[注]');
	});

	it('leaves ellipsis footnotes unchanged when footnotes are off', () => {
		assert.equal(typeText('脚注【……1】\n【……1】：', footnoteOff), '脚注【……1】\n【……1】:');
		assert.equal(typeText('【……1】', supOnly), '【……1】');
		assert.equal(typeText('x……2……', supOnly), 'x^2^');
	});

	it('keeps superscript working when both footnotes and superscript are on', () => {
		assert.equal(typeText('【……1】和x……2……', bothOn), '[^1]和x^2^');
		assert.equal(typeText('他说……然后……', bothOn), '他说……然后……');
		assert.equal(typeText('……', bothOn), '……');
	});

	it('does not convert ellipsis footnotes inside code', () => {
		assert.equal(typeText('···\n【……1】\n···'), '```\n【……1】\n```');
		assert.equal(typeText('`【……1】`'), '`【……1】`');
	});
});
