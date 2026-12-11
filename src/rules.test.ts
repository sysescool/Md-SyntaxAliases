import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AliasSettings, defaultSettings, evaluate, TextReplacement } from './rules';

function typeChar(before: string, inserted: string, settings: AliasSettings = defaultSettings): TextReplacement | null {
	return evaluate(before + inserted, before.length, inserted, settings);
}

function expectReplace(before: string, inserted: string, insert: string, coveredBefore = 0, settings: AliasSettings = defaultSettings): void {
	const result = typeChar(before, inserted, settings);
	assert.ok(result, `expected ${JSON.stringify(before + inserted)} to convert`);
	assert.equal(result.insert, insert);
	assert.equal(result.from, before.length - coveredBefore);
	assert.equal(result.to, before.length + inserted.length);
	assert.equal(result.original, before.slice(before.length - coveredBefore) + inserted);
}

function expectKeep(before: string, inserted: string, settings: AliasSettings = defaultSettings): void {
	assert.equal(typeChar(before, inserted, settings), null);
}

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

describe('line-start marks', () => {
	it('converts a blockquote marker at the start of a line', () => {
		expectReplace('', '》', '>');
		expectReplace('  ', '》', '>');
		expectReplace('\t', '》', '>');
		expectReplace('>', '》', '>');
		expectReplace('hello\n', '》', '>');
	});

	it('leaves a book-title mark inside a sentence', () => {
		expectKeep('《三体', '》');
		expectKeep('hello', '》');
	});

	it('converts heading and list markers only at the start of a line', () => {
		expectReplace('', '＃', '#');
		expectReplace('##', '＃', '#');
		expectKeep('第', '＃');
		expectReplace('', '－', '-');
		expectReplace('--', '－', '-');
		expectKeep('2024', '－');
	});

	it('respects the line-start switch', () => {
		const settings = { ...defaultSettings, lineStart: false };
		expectKeep('', '》', settings);
		expectKeep('', '＃', settings);
		expectKeep('', '－', settings);
	});
});

describe('inline marks', () => {
	it('converts emphasis, code, and escape characters anywhere', () => {
		expectReplace('这是', '＊', '*');
		expectReplace('', '＿', '_');
		expectReplace('code', '｀', '`');
		expectReplace('', '＼', '\\');
	});

	it('converts a tilde only as the second of a pair', () => {
		expectKeep('5', '～');
		expectReplace('～', '～', '~~', 1);
		expectReplace('~', '～', '~~', 1);
		expectReplace('~~', '～', '~~', 1);
		expectKeep('~~~', '～');
	});

	it('respects the inline switch', () => {
		const settings = { ...defaultSettings, inline: false };
		expectKeep('这是', '＊', settings);
		expectKeep('～', '～', settings);
		expectKeep('', '｀', settings);
	});
});

describe('tables, links, and images', () => {
	it('converts a fullwidth pipe anywhere outside code', () => {
		expectReplace('a', '｜', '|');
		expectKeep('a', '｜', { ...defaultSettings, table: false });
	});

	it('converts an image marker only after whitespace', () => {
		expectReplace('！', '【', '![', 1);
		expectReplace(' !', '【', '![', 1);
		expectReplace('\n！', '【', '![', 1);
		expectKeep('注意！', '【');
	});

	it('converts a link when the destination parenthesis is typed', () => {
		expectReplace('【文字】', '（', '[文字](', 4);
		expectReplace('[文字]', '（', '[文字](', 4);
		expectKeep('【注释', '】');
		expectKeep('他说', '（');
		expectKeep(`【${'字'.repeat(201)}】`, '（');
	});

	it('converts a closing parenthesis inside a link destination', () => {
		expectReplace('[文字](url', '）', ')');
		expectReplace('[文字](foo(bar', '）', ')');
		expectKeep('（你好', '）');
		expectKeep('计算 (a', '）');
	});

	it('respects the link switch', () => {
		const settings = { ...defaultSettings, link: false };
		expectKeep('【文字】', '（', settings);
		expectKeep('！', '【', settings);
		expectKeep('[文字](url', '）', settings);
	});
});

describe('code regions', () => {
	it('does not convert inside a fenced block, except the fullwidth backtick', () => {
		expectKeep('```\n', '｜');
		expectKeep('```\r\n', '｜');
		expectKeep('```\n', '》');
		expectReplace('```\n', '｀', '`');
		expectReplace('```js', '｜', '|');
		expectReplace('```\ncode\n```\n', '｜', '|');
	});

	it('does not convert inside inline code', () => {
		expectKeep('`code', '｜');
		expectReplace('`code`', '｜', '|');
		expectReplace('\\`', '｜', '|');
		expectReplace('`code', '｀', '`');
	});

	it('does not apply extra mappings inside code', () => {
		const settings = { ...defaultSettings, extraMappings: '※ *' };
		expectKeep('```\n', '※', settings);
		expectReplace('done ', '※', '*', 0, settings);
	});
});

describe('math, code dots, and extended syntax', () => {
	const dots = '\u2026\u2026';

	it('converts yen to inline and block math delimiters', () => {
		expectReplace('', '￥', '$');
		expectReplace('  ', '￥', '$');
		expectReplace('$', '￥', '$');
		expectReplace('$$', '￥', '$');
		expectReplace('$x+1', '￥', '$');
		expectReplace('￥', '￥', '$$', 1);
		expectKeep('价格', '￥');
		expectKeep('100', '￥');
		expectKeep('价格￥', '￥');
		expectKeep('`x', '￥');
		expectKeep('```\n', '￥');
	});

	it('converts a middle dot to a backtick, including fences of three or more', () => {
		expectReplace('', '\u00B7', '`');
		expectReplace('use ', '\u00B7', '`');
		expectReplace('`', '\u00B7', '`');
		expectReplace('``', '\u00B7', '`');
		expectReplace('```', '\u00B7', '`');
		expectReplace('````', '\u00B7', '`');
		expectReplace('`code', '\u00B7', '`');
		expectReplace('`中文', '\u00B7', '`');
		expectReplace('', '\u30FB', '`');
		expectKeep('迈克尔', '\u00B7');
		expectReplace('```\n', '\u00B7', '`');
		expectKeep('```\ncode', '\u00B7');
	});

	it('converts highlight, insert, subscript, and superscript', () => {
		expectReplace('', '＝', '=');
		expectReplace('=', '＝', '=');
		expectReplace('', '＋', '+');
		expectReplace('+', '＋', '+');
		expectReplace('～sub', '～', '~sub~', 4);
		expectReplace('~n-1', '～', '~n-1~', 4);
		expectKeep('～你好', '～');
		expectKeep('~~strike', '～');
		expectReplace('~~strike～', '～', '~~', 1);
		expectReplace('E', '＾', '^');
		expectKeep('x', dots);
		expectKeep('他说', dots);
		expectReplace(`x${dots}2`, dots, '^2^', dots.length + 1);
		expectReplace(`x${dots}2\u2026`, '\u2026', '^2^', dots.length + 2);
		expectKeep(`他说${dots}然后`, dots);
		expectKeep('`x', '＝');
		expectKeep('```\n', '＋');
	});

	it('respects the inline switch', () => {
		const settings = { ...defaultSettings, inline: false };
		expectKeep('', '￥', settings);
		expectKeep('', '\u00B7', settings);
		expectKeep('', '＝', settings);
		expectKeep('～sub', '～', settings);
		expectKeep(`x${dots}2`, dots, settings);
	});
});

describe('typed sequences for the added syntax', () => {
	it('types inline $...$ and block $$ from ￥', () => {
		assert.equal(typeText('￥x￥'), '$x$');
		assert.equal(typeText('￥￥'), '$$');
		assert.equal(typeText('￥￥\n公式\n￥￥'), '$$\n公式\n$$');
		assert.equal(typeText('text\n￥￥'), 'text\n$$');
		assert.equal(typeText('\t￥￥'), '\t$$');
		assert.equal(typeText('¥x¥'), '$x$');
		assert.equal(typeText('价格￥100'), '价格￥100');
		assert.equal(typeText('\\$x￥'), '\\$x￥');
	});

	it('types inline code and fences of three or more from ·', () => {
		assert.equal('\u00B7'.codePointAt(0), 0x00b7);
		assert.equal(typeText('·code·'), '`code`');
		assert.equal(typeText('·中文·'), '`中文`');
		assert.equal(typeText('···'), '```');
		assert.equal(typeText('····'), '````');
		assert.equal(typeText('·····'), '`````');
		assert.equal(typeText('···\nbody\n···'), '```\nbody\n```');
		assert.equal(typeText('····\ncode\n····'), '````\ncode\n````');
		assert.equal(typeText('···\ncode·'), '```\ncode·');
		assert.equal(typeText('迈克尔·乔丹'), '迈克尔·乔丹');
		assert.equal(typeText('A·B'), 'A·B');
		assert.equal(typeText('\u30FB\u30FB\u30FB'), '```');
	});

	it('types highlight, insert, subscript, and superscript', () => {
		assert.equal(typeText('＝＝mark＝＝'), '==mark==');
		assert.equal(typeText('＝＝高亮＝＝'), '==高亮==');
		assert.equal(typeText('＋＋insert＋＋'), '++insert++');
		assert.equal(typeText('～sub～'), '~sub~');
		assert.equal(typeText('～n-1～'), '~n-1~');
		assert.equal(typeText('～(n+1)～'), '~(n+1)~');
		assert.equal(typeText('～你好～'), '～你好～');
		assert.equal(typeText('～a b～'), '～a b～');
		assert.equal(typeText('～～strike～～'), '~~strike~~');
		assert.equal(typeText('＾2＾'), '^2^');
		assert.equal(typeText('x……2……'), 'x^2^');
		assert.equal(typeText('x……(n+1)……'), 'x^(n+1)^');
		assert.equal(typeText('x……2……', defaultSettings, false), 'x^2^');
		assert.equal(typeText('……'), '……');
		assert.equal(typeText('x…………'), 'x…………');
		assert.equal(typeText('他说……然后……'), '他说……然后……');
	});

	it('leaves the new sequences unchanged when inline replacement is off', () => {
		const settings = { ...defaultSettings, inline: false };
		assert.equal(typeText('￥x￥', settings), '￥x￥');
		assert.equal(typeText('···', settings), '···');
		assert.equal(typeText('＝＝mark＝＝', settings), '＝＝mark＝＝');
		assert.equal(typeText('＋＋insert＋＋', settings), '＋＋insert＋＋');
		assert.equal(typeText('～sub～', settings), '～sub～');
		assert.equal(typeText('x……2……', settings), 'x……2……');
	});
});

describe('extra mappings and guards', () => {
	it('applies a custom one-character mapping', () => {
		const settings = { ...defaultSettings, extraMappings: '※ *' };
		expectReplace('', '※', '*', 0, settings);
	});

	it('ignores reserved characters and malformed entries in the extra list', () => {
		const settings = { ...defaultSettings, extraMappings: '》 x,你好 y,※,，※ *' };
		expectKeep('第', '》', { ...settings, lineStart: false });
		expectReplace('', '※', '*', 0, settings);
		expectKeep('', '你好', settings);
	});

	it('leaves prose punctuation and multi-character input unchanged', () => {
		expectKeep('句', '。');
		expectKeep('啊', '，');
		expectKeep('', '《');
		expectKeep('词', '—');
		expectKeep('', '你好');
		expectKeep('', '！');
	});

	it('does nothing when the plugin is disabled', () => {
		const settings = { ...defaultSettings, enabled: false, extraMappings: '＋ +' };
		expectKeep('', '》', settings);
		expectKeep('', '＋', settings);
	});

	it('uses the fullwidth code points these rules are written for', () => {
		assert.equal('》'.codePointAt(0), 0x300b);
		assert.equal('＃'.codePointAt(0), 0xff03);
		assert.equal('－'.codePointAt(0), 0xff0d);
		assert.equal('＊'.codePointAt(0), 0xff0a);
		assert.equal('＿'.codePointAt(0), 0xff3f);
		assert.equal('｀'.codePointAt(0), 0xff40);
		assert.equal('＼'.codePointAt(0), 0xff3c);
		assert.equal('｜'.codePointAt(0), 0xff5c);
		assert.equal('～'.codePointAt(0), 0xff5e);
		assert.equal('—'.codePointAt(0), 0x2014);
		assert.equal('￥'.codePointAt(0), 0xffe5);
		assert.equal('\u00B7'.codePointAt(0), 0x00b7);
		assert.equal('＝'.codePointAt(0), 0xff1d);
		assert.equal('＋'.codePointAt(0), 0xff0b);
		assert.equal('＾'.codePointAt(0), 0xff3e);
		assert.equal('\u2026'.codePointAt(0), 0x2026);
	});
});
