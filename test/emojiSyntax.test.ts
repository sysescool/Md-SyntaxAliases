import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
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

const emojiOn = normalizeSettings({ features: { emoji: true } });
const emojiOff = normalizeSettings({ features: { emoji: false } });
const cleared = normalizeSettings({
	aliases: { ...defaultSettings.aliases, ':': [] },
	features: { emoji: true },
});

describe('emoji shortcodes with fullwidth colons', () => {
	it('converts the reported sentence when Markdown emoji is on', () => {
		assert.equal(typeText('这有一个表情：joy：', emojiOn), '这有一个表情:joy:');
	});

	it('converts shortcodes with the default colon alias', () => {
		assert.equal(defaultSettings.aliases[':'].includes('：'), true);
		assert.equal(typeText('：smile：', emojiOn), ':smile:');
		assert.equal(typeText('好：smile：啊', emojiOn), '好:smile:啊');
		assert.equal(typeText('：+1：和：joy：', emojiOn), ':+1:和:joy:');
	});

	it('leaves fullwidth colons when Markdown emoji is off', () => {
		assert.equal(typeText('这有一个表情：joy：', emojiOff), '这有一个表情：joy：');
		assert.equal(typeText('这有一个表情：joy：'), '这有一个表情：joy：');
		assert.equal(typeText('：smile：'), '：smile：');
	});

	it('does not convert emoji colons after the colon alias is cleared', () => {
		assert.equal(typeText('这有一个表情：joy：', cleared), '这有一个表情：joy：');
	});

	it('does not convert emoji colons inside code', () => {
		assert.equal(typeText('···\n这有一个表情：joy：\n···', emojiOn), '```\n这有一个表情：joy：\n```');
		assert.equal(typeText('`：joy：`', emojiOn), '`：joy：`');
	});

	it('still converts a definition colon after ] when emoji is off', () => {
		assert.equal(typeText('[文字]： /url', emojiOff), '[文字]: /url');
	});
});
