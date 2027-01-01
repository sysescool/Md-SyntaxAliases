import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	AliasSettings,
	canEvaluateTyped,
	defaultSettings,
	evaluate,
	evaluateTyped,
	normalizeSettings,
	parseAliasList,
} from '../src/rules';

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

function withAliases(overrides: Record<string, string[]>, base: AliasSettings = defaultSettings): AliasSettings {
	return normalizeSettings({
		aliases: {
			...base.aliases,
			...overrides,
		},
		delayMs: base.delayMs,
		features: base.features,
	});
}

const autolink = withAliases({ '<': ['＜'] });
const underscoreDash = withAliases({ '_': ['＿', '——'] });
const quoteCloser = withAliases({ '<': ['＜'], '>': ['》', '＞'] });

describe('block quotes containing other elements', () => {
	it('converts headings, lists, and nested quotes inside a block quote', () => {
		assert.equal(typeText('》 ＃ heading'), '> # heading');
		assert.equal(typeText('> ＃ heading'), '> # heading');
		assert.equal(typeText('》 ＃＃ 二级'), '> ## 二级');
		assert.equal(typeText('》 － item'), '> - item');
		assert.equal(typeText('》 ＊ item'), '> * item');
		assert.equal(typeText('》 ＋ item'), '> + item');
		assert.equal(typeText('》 》 nested'), '> > nested');
		assert.equal(typeText('》》 nested'), '>> nested');
		assert.equal(typeText('》 外层\n》 》 内层'), '> 外层\n> > 内层');
	});

	it('converts inline marks, code, lists, tasks, tables, and images inside a quote', () => {
		assert.equal(typeText('》 ＊斜体＊'), '> *斜体*');
		assert.equal(typeText('》 ＿粗＿'), '> _粗_');
		assert.equal(typeText('》 ·code·'), '> `code`');
		assert.equal(typeText('》 1。 item'), '> 1. item');
		assert.equal(typeText('》 １． 项目'), '> 1. 项目');
		assert.equal(typeText('》 － 【 】 task'), '> - [ ] task');
		assert.equal(typeText('》 ｜ a ｜'), '> | a |');
		assert.equal(typeText('》 ！【图】（https://example.com）'), '> ![图](https://example.com)');
	});

	it('still leaves book-title marks and mid-sentence hashes unchanged', () => {
		assert.equal(typeText('《三体》'), '《三体》');
		assert.equal(typeText('》 第＃'), '> 第＃');
		assert.equal(typeText('》 2024－'), '> 2024－');
	});

	it('does not convert quoted syntax inside code', () => {
		assert.equal(typeText('···\n》 ＃ heading\n···'), '```\n》 ＃ heading\n```');
		assert.equal(typeText('`》 ＃`'), '`》 ＃`');
	});
});

describe('multi-character underscore aliases', () => {
	it('parses —— as one alias made of two em dashes', () => {
		assert.deepEqual(parseAliasList('＿, ——', '_'), ['＿', '——']);
		assert.equal('——'.codePointAt(0), 0x2014);
		assert.equal([...'——'].length, 2);
		assert.deepEqual(underscoreDash.aliases['_'], ['＿', '——']);
	});

	it('converts each —— to one underscore, including bold', () => {
		assert.equal(typeText('＿＿bold＿＿', underscoreDash), '__bold__');
		assert.equal(typeText('——bold——', underscoreDash), '_bold_');
		assert.equal(typeText('————bold————', underscoreDash), '__bold__');
		assert.equal(typeText('——————bold——————', underscoreDash), '___bold___');
		assert.equal(typeText('——斜体——', underscoreDash), '_斜体_');
	});

	it('converts —— when an input method commits both dashes at once', () => {
		const spec = evaluate('——', 0, '——', underscoreDash);
		assert.ok(spec);
		assert.equal(spec.insert, '_');
		assert.equal(spec.original, '——');
		assert.equal(evaluateTyped('——bold', 0, '——', underscoreDash)?.insert, '_');
		assert.equal(canEvaluateTyped('——', underscoreDash), true);
	});

	it('leaves a single em dash and default prose unchanged', () => {
		assert.equal(typeText('—', underscoreDash), '—');
		assert.equal(typeText('词—', underscoreDash), '词—');
		assert.equal(typeText('中文——中文'), '中文——中文');
		assert.equal(typeText('词—'), '词—');
	});

	it('does not convert —— inside code', () => {
		assert.equal(typeText('···\n——bold——\n···', underscoreDash), '```\n——bold——\n```');
		assert.equal(typeText('`——`', underscoreDash), '`——`');
	});

	it('lets a shorter prefix alias convert first when that shorter rule applies', () => {
		const settings = withAliases({
			'-': ['－', '—'],
			'_': ['＿', '——'],
		});
		assert.equal(typeText('—', settings), '-');
		assert.equal(typeText('——', settings), '--');
		assert.equal(typeText('词——', settings), '词_');
	});
});

describe('backtick alias list parsing', () => {
	it('inspects the reported backtick alias string as Unicode', () => {
		const raw = '｀, ·, ・, ｀';
		const marks = [...raw].filter(char => char !== ',' && char !== ' ');
		assert.deepEqual(marks.map(char => char.codePointAt(0)), [0xff40, 0x00b7, 0x30fb, 0xff40]);
		assert.deepEqual(parseAliasList(raw, '`'), ['｀', '·', '・']);
	});

	it('drops a repeated last alias and an alias that is the backtick itself', () => {
		assert.deepEqual(parseAliasList('｀, ·, ・, ｀', '`'), ['\uFF40', '\u00B7', '\u30FB']);
		assert.deepEqual(parseAliasList('｀, ·, ・, `', '`'), ['\uFF40', '\u00B7', '\u30FB']);
		assert.equal(typeText('这是 ｀code｀'), '这是 `code`');
	});

	it('keeps a last alias whose code point only looks like a grave accent', () => {
		assert.deepEqual(parseAliasList('｀, ·, ・, ˋ', '`'), ['\uFF40', '\u00B7', '\u30FB', '\u02CB']);
		assert.deepEqual(parseAliasList('｀, ·, ・, ‵', '`'), ['\uFF40', '\u00B7', '\u30FB', '\u2035']);
		const modifier = withAliases({ '`': parseAliasList('｀, ·, ・, ˋ', '`') });
		assert.equal(typeText('ˋcodeˋ', modifier), '`code`');
		assert.equal(typeText('迈克尔ˋ乔丹', modifier), '迈克尔ˋ乔丹');
		const prime = withAliases({ '`': parseAliasList('｀, ·, ・, ‵', '`') });
		assert.equal(typeText('‵code‵', prime), '`code`');
	});

	it('keeps middle-dot lookalikes distinct', () => {
		assert.equal('\u00B7'.codePointAt(0), 0x00b7);
		assert.equal('\u30FB'.codePointAt(0), 0x30fb);
		assert.notEqual('\u00B7', '\u30FB');
		assert.notEqual('\u00B7', '\u2022');
		assert.deepEqual(parseAliasList('｀, ·, ・, •', '`'), ['\uFF40', '\u00B7', '\u30FB', '\u2022']);
	});
});

describe('autolink aliases', () => {
	it('converts aliased angle brackets around a URL or email', () => {
		assert.equal(typeText('＜https://www.markdownguide.org》', autolink), '<https://www.markdownguide.org>');
		assert.equal(typeText('＜http://example.com》', autolink), '<http://example.com>');
		assert.equal(typeText('＜fake@example.com》', autolink), '<fake@example.com>');
		assert.equal(typeText('＜https://www.markdownguide.org>', autolink), '<https://www.markdownguide.org>');
		assert.equal(typeText('＜fake@example.com>', autolink), '<fake@example.com>');
	});

	it('accepts a fullwidth greater-than alias when it is configured', () => {
		assert.equal(typeText('＜https://joplinapp.org＞', quoteCloser), '<https://joplinapp.org>');
		assert.equal(typeText('＜fake@example.com＞', quoteCloser), '<fake@example.com>');
	});

	it('does not convert arbitrary angle-bracket text', () => {
		assert.equal(typeText('＜hello》', autolink), '<hello》');
		assert.equal(typeText('＜not-a-url》', autolink), '<not-a-url》');
		assert.equal(typeText('＜https://example.com/a b》', autolink), '<https://example.com/a b》');
		assert.equal(typeText('＜》', autolink), '<》');
		assert.equal(typeText('这是 ＜s>删除</s> 混合', autolink), '这是 <s>删除</s> 混合');
	});

	it('still treats a leading quote alias as a block quote', () => {
		assert.equal(typeText('》引用', autolink), '>引用');
		assert.equal(typeText('《三体》', autolink), '《三体》');
	});

	it('does not convert autolink aliases inside code', () => {
		assert.equal(typeText('···\n＜https://example.com》\n···', autolink), '```\n＜https://example.com》\n```');
		assert.equal(typeText('`＜fake@example.com》`', autolink), '`＜fake@example.com》`');
	});

	it('converts an autolink inside a block quote', () => {
		assert.equal(typeText('》 ＜https://example.com》', autolink), '> <https://example.com>');
	});
});
