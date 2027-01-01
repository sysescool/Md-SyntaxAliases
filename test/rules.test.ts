import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderAliasDialog } from '../src/aliasDialog';
import { defaultMarkdownFeatures, symbolInputsEnabled } from '../src/markdownFeatures';
import { languageProfiles } from '../src/profileRegistry';
import {
	AliasSettings,
	defaultSettings,
	evaluate,
	evaluateOpener,
	evaluateTyped,
	formatAliasList,
	normalizeSettings,
	parseAliasList,
	settingsFromStored,
	TextReplacement,
} from '../src/rules';
import { aliasSettingKey, settingKeys, syntaxSymbols } from '../src/symbols';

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

function withFeatures(features: Partial<AliasSettings['features']>, base: AliasSettings = defaultSettings): AliasSettings {
	return normalizeSettings({
		aliases: base.aliases,
		delayMs: base.delayMs,
		features: { ...base.features, ...features },
	});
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
});

describe('tables, links, and images', () => {
	it('converts a fullwidth pipe anywhere outside code', () => {
		expectReplace('a', '｜', '|');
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

	it('keeps the link when Joplin auto-closes the fullwidth parenthesis', () => {
		const spec = evaluateTyped('【文字】（）', '【文字】'.length, '（）', defaultSettings);
		assert.ok(spec);
		assert.equal(spec.insert, '[文字]()');
		assert.equal(spec.cursor, '[文字]('.length);
		assert.equal(spec.original, '【文字】（）');

		const quoted = withAliases({
			'[': ['「'],
			']': ['」'],
			'(': ['（'],
			')': ['）'],
		});
		const paired = evaluateTyped('「标题」（）', '「标题」'.length, '（）', quoted);
		assert.ok(paired);
		assert.equal(paired.insert, '[标题]()');
		assert.equal(paired.cursor, '[标题]('.length);
		assert.equal(evaluateTyped('他说（）', '他说'.length, '（）', defaultSettings), null);

		const typed = evaluateOpener('【文字】（ab）', '【文字】'.length, '（', '）', defaultSettings);
		assert.ok(typed);
		assert.equal(typed.insert, '[文字](ab)');
		assert.equal(typed.cursor, '[文字](ab'.length);
	});

	it('converts a closing parenthesis inside a link destination', () => {
		expectReplace('[文字](url', '）', ')');
		expectReplace('[文字](foo(bar', '）', ')');
		expectKeep('（你好', '）');
		expectKeep('计算 (a', '）');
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

	it('converts highlight and a line of plus signs by default', () => {
		expectReplace('', '＝', '=');
		expectReplace('=', '＝', '=');
		expectReplace('', '＋', '+');
		expectReplace('+', '＋', '+');
		expectKeep('文字', '＋');
		expectKeep('E', '＾');
		expectKeep('`x', '＝');
		expectKeep('```\n', '＋');
	});

	it('converts subscript, superscript, and insert when those extensions are on', () => {
		const on = withFeatures({ sub: true, sup: true, insert: true });
		expectReplace('～sub', '～', '~sub~', 4, on);
		expectReplace('~n-1', '～', '~n-1~', 4, on);
		expectKeep('～你好', '～', on);
		expectKeep('~~strike', '～', on);
		expectReplace('~~strike～', '～', '~~', 1);
		expectReplace('[', '＾', '^');
		expectReplace('X＾2', '＾', '^2^', 2, on);
		expectKeep('x', dots, on);
		expectKeep('他说', dots, on);
		expectReplace(`x${dots}2`, dots, '^2^', dots.length + 1, on);
		expectReplace(`x${dots}2\u2026`, '\u2026', '^2^', dots.length + 2, on);
		expectKeep(`他说${dots}然后`, dots, on);
		expectReplace('文字', '＋', '+', 0, on);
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

	it('types highlight by default, and insert, subscript, and superscript when enabled', () => {
		assert.equal(typeText('＝＝mark＝＝'), '==mark==');
		assert.equal(typeText('＝＝高亮＝＝'), '==高亮==');
		assert.equal(typeText('＋＋insert＋＋'), '++insert＋＋');
		assert.equal(typeText('～sub～'), '～sub～');
		assert.equal(typeText('～～strike～～'), '~~strike~~');
		assert.equal(typeText('＾2＾'), '＾2＾');
		assert.equal(typeText('x……2……'), 'x……2……');
		const on = withFeatures({ sub: true, sup: true, insert: true });
		assert.equal(typeText('＋＋insert＋＋', on), '++insert++');
		assert.equal(typeText('～sub～', on), '~sub~');
		assert.equal(typeText('～n-1～', on), '~n-1~');
		assert.equal(typeText('～(n+1)～', on), '~(n+1)~');
		assert.equal(typeText('～你好～', on), '～你好～');
		assert.equal(typeText('～a b～', on), '～a b～');
		assert.equal(typeText('＾2＾', on), '^2^');
		assert.equal(typeText('x……2……', on), 'x^2^');
		assert.equal(typeText('x……(n+1)……', on), 'x^(n+1)^');
		assert.equal(typeText('x……2……', on, false), 'x^2^');
		assert.equal(typeText('……', on), '……');
		assert.equal(typeText('x…………', on), 'x…………');
		assert.equal(typeText('他说……然后……', on), '他说……然后……');
	});
});

describe('simplified Chinese defaults', () => {
	it('loads the zh-CN profile, including symbols that stay empty', () => {
		assert.equal(languageProfiles.length, 1);
		assert.equal(languageProfiles[0].id, 'zh-CN');
		assert.equal(languageProfiles[0].name, '中文（简体）');
		assert.deepEqual(defaultSettings.aliases['#'], ['\uFF03']);
		assert.deepEqual(defaultSettings.aliases['>'], ['\u300B']);
		assert.deepEqual(defaultSettings.aliases['-'], ['\uFF0D']);
		assert.deepEqual(defaultSettings.aliases['*'], ['\uFF0A']);
		assert.deepEqual(defaultSettings.aliases['_'], ['\uFF3F']);
		assert.deepEqual(defaultSettings.aliases['`'], ['\uFF40', '\u00B7', '\u30FB']);
		assert.deepEqual(defaultSettings.aliases['~'], ['\uFF5E']);
		assert.deepEqual(defaultSettings.aliases['^'], ['\uFF3E', '\u2026\u2026']);
		assert.deepEqual(defaultSettings.aliases['='], ['\uFF1D']);
		assert.deepEqual(defaultSettings.aliases['+'], ['\uFF0B']);
		assert.deepEqual(defaultSettings.aliases['\\'], ['\uFF3C']);
		assert.deepEqual(defaultSettings.aliases['$'], ['\u00A5', '\uFFE5']);
		assert.deepEqual(defaultSettings.aliases['|'], ['\uFF5C']);
		assert.deepEqual(defaultSettings.aliases['!'], ['\uFF01']);
		assert.deepEqual(defaultSettings.aliases['['], ['\u3010']);
		assert.deepEqual(defaultSettings.aliases[']'], ['\u3011']);
		assert.deepEqual(defaultSettings.aliases['('], ['\uFF08']);
		assert.deepEqual(defaultSettings.aliases[')'], ['\uFF09']);
		assert.deepEqual(defaultSettings.aliases['0'], ['\uFF10']);
		assert.deepEqual(defaultSettings.aliases['1'], ['\uFF11']);
		assert.deepEqual(defaultSettings.aliases['2'], ['\uFF12']);
		assert.deepEqual(defaultSettings.aliases['3'], ['\uFF13']);
		assert.deepEqual(defaultSettings.aliases['4'], ['\uFF14']);
		assert.deepEqual(defaultSettings.aliases['5'], ['\uFF15']);
		assert.deepEqual(defaultSettings.aliases['6'], ['\uFF16']);
		assert.deepEqual(defaultSettings.aliases['7'], ['\uFF17']);
		assert.deepEqual(defaultSettings.aliases['8'], ['\uFF18']);
		assert.deepEqual(defaultSettings.aliases['9'], ['\uFF19']);
		assert.deepEqual(defaultSettings.aliases['.'], ['\u3002', '\uFF0E']);
		assert.deepEqual(defaultSettings.aliases[':'], ['\uFF1A']);
		assert.deepEqual(defaultSettings.aliases['{'], []);
		assert.deepEqual(defaultSettings.aliases['}'], []);
		assert.deepEqual(defaultSettings.aliases['<'], []);
	});

	it('converts a Chinese full stop only after an ordered-list number', () => {
		expectReplace('1', '。', '.');
		expectReplace('  12', '。', '.');
		expectReplace('\t3', '。', '.');
		expectKeep('', '。');
		expectKeep('句', '。');
		expectKeep('价格3', '。');
		expectKeep('1.2', '。');
		expectKeep('1234567890', '。');
		expectKeep('```\n1', '。');
	});

	it('converts a fullwidth numbered list marker to ASCII', () => {
		expectKeep('１', '．');
		expectKeep('１', '。');
		expectKeep('１', '.');
		expectReplace('1', '．', '.');
		expectReplace('１．', '　', '1. ', 2);
		expectReplace('１。', ' ', '1. ', 2);
		expectReplace('１.', '\u3000', '1. ', 2);
		expectReplace('１２．', '　', '12. ', 3);
		expectReplace('  ３．', '　', '3. ', 2);
		expectKeep('', '．');
		expectKeep('句', '．');
		expectKeep('价格３', '．');
		expectKeep('１２３４５６７８９０', '．');
		expectKeep('```\n１', '．');
		expectKeep('１．', '项');
		assert.equal(typeText('１。　项目'), '1. 项目');
		assert.equal(typeText('１．'), '１．');
		assert.equal(typeText('一。　项目'), '一。　项目');
	});

	it('uses configured digit aliases for ordered lists', () => {
		const settings = withAliases({
			'1': ['１', '一'],
			'2': ['２', '二'],
			'3': ['３', '三'],
		});
		assert.equal(typeText('一。　', settings), '1. ');
		assert.equal(typeText('二。　第二', settings), '2. 第二');
		assert.equal(typeText('三。\n', settings), '三。\n');
		assert.equal(typeText('一般来说', settings), '一般来说');
		const cleared = withAliases({ '1': [] });
		assert.equal(typeText('１。　项目', cleared), '１。　项目');
	});

	it('leaves prose punctuation and multi-character input unchanged', () => {
		expectKeep('句', '。');
		expectKeep('啊', '，');
		expectKeep('', '《');
		expectKeep('词', '—');
		expectKeep('', '你好');
		expectKeep('', '！');
	});
});

describe('alias lists', () => {
	it('splits on commas and drops the syntax symbol itself', () => {
		assert.deepEqual(parseAliasList(' ¥, ￥，€, $, , ＊ ', '$'), ['\u00A5', '\uFFE5', '€', '＊']);
		assert.equal(formatAliasList(['¥', '￥']), '¥, ￥');
		assert.deepEqual(parseAliasList('＿, ——', '_'), ['＿', '——']);
		assert.deepEqual(parseAliasList('｀, ·, ・, ｀', '`'), ['\uFF40', '\u00B7', '\u30FB']);
	});

	it('reads stored comma-separated settings', () => {
		const values: Record<string, unknown> = {};
		for (const spec of syntaxSymbols) {
			values[aliasSettingKey(spec.id)] = spec.symbol === '$' ? '€，¥, ￥' : formatAliasList(defaultSettings.aliases[spec.symbol]);
		}
		const settings = settingsFromStored(values);
		assert.deepEqual(settings.aliases['$'], ['€', '\u00A5', '\uFFE5']);
		assert.deepEqual(settings.aliases['#'], defaultSettings.aliases['#']);
	});

	it('falls back to the default profile when settings are missing', () => {
		assert.deepEqual(normalizeSettings(null).aliases, defaultSettings.aliases);
		assert.equal(normalizeSettings(null).delayMs, 100);
		assert.equal(normalizeSettings(null).tableEditing, true);
		assert.equal(settingsFromStored({}, undefined, false).tableEditing, false);
	});

	it('keeps a replacement delay of zero and ignores a negative delay', () => {
		assert.equal(defaultSettings.delayMs, 100);
		assert.equal(settingsFromStored({ [settingKeys.delay]: 0 }).delayMs, 0);
		assert.equal(settingsFromStored({ [settingKeys.delay]: 250 }).delayMs, 250);
		assert.equal(settingsFromStored({ [settingKeys.delay]: -5 }).delayMs, 100);
		assert.equal(normalizeSettings({ aliases: defaultSettings.aliases, delayMs: 0 }).delayMs, 0);
	});

	it('uses the dollar rule for every alias in the $ list', () => {
		const settings = withAliases({ '$': ['¥', '￥', '€'] });
		expectReplace('', '€', '$', 0, settings);
		expectReplace('€', '€', '$$', 1, settings);
		expectReplace('￥', '€', '$$', 1, settings);
		expectKeep('价格', '€', settings);
		expectReplace('', '￥', '$', 0, settings);
		assert.equal(typeText('€x€', settings), '$x$');
	});

	it('gives a repeated alias to the symbol listed earlier', () => {
		const star = syntaxSymbols.findIndex(spec => spec.symbol === '*');
		const dollar = syntaxSymbols.findIndex(spec => spec.symbol === '$');
		assert.ok(star >= 0 && dollar > star);
		const settings = withAliases({
			'*': ['€', ...defaultSettings.aliases['*']],
			'$': ['€', ...defaultSettings.aliases['$']],
		});
		expectReplace('价格', '€', '*', 0, settings);
		expectReplace('', '￥', '$', 0, settings);
		assert.ok(!settings.aliases['$'].includes('€'));
	});

	it('leaves a symbol unchanged when its list is empty', () => {
		const settings = withAliases({ '>': [] });
		expectKeep('', '》', settings);
		expectReplace('', '＃', '#', 0, settings);
	});

	it('replaces a filled-in alias for symbols that have no default', () => {
		expectKeep('', '＜');
		const settings = withAliases({ '<': ['＜'] });
		expectReplace('', '＜', '<', 0, settings);
		expectKeep('```\n', '＜', settings);
	});

	it('follows the backtick rule for aliases other than the fullwidth grave', () => {
		const settings = withAliases({ '`': ['｀', '·', '・', '※'] });
		expectReplace('', '※', '`', 0, settings);
		expectKeep('迈克尔', '※', settings);
		expectReplace('```\n', '｀', '`', 0, settings);
	});

	it('does not convert a custom alias inside code', () => {
		const settings = withAliases({ '*': ['＊', '※'] });
		expectKeep('```\n', '※', settings);
		expectReplace('done ', '※', '*', 0, settings);
	});

	it('enables an extended-only symbol when any of its extensions is on', () => {
		assert.equal(symbolInputsEnabled('*', defaultMarkdownFeatures), true);
		assert.equal(symbolInputsEnabled('^', defaultMarkdownFeatures), true);
		assert.equal(symbolInputsEnabled('^', { ...defaultMarkdownFeatures, footnote: false }), false);
		assert.equal(symbolInputsEnabled('^', { ...defaultMarkdownFeatures, footnote: false, sup: true }), true);
		assert.equal(symbolInputsEnabled('$', { ...defaultMarkdownFeatures, katex: false, toc: false }), false);
	});

	it('renders one editable row for every syntax symbol', () => {
		const html = renderAliasDialog({
			profileId: 'zh-CN',
			profiles: [{ id: 'zh-CN', name: '中文（简体）' }],
			aliases: { dollar: '¥, ￥' },
		});
		assert.match(html, /overflow-y:\s*auto/);
		assert.match(html, /name="dollar" value="¥, ￥"/);
		assert.match(html, /<th class="sym" scope="row">\$<\/th>/);
		for (const spec of syntaxSymbols) assert.match(html, new RegExp(`name="${spec.id}"`));
	});

	it('disables an extended-only row and shows which extensions would enable it', () => {
		const html = renderAliasDialog({
			profileId: 'zh-CN',
			profiles: [{ id: 'zh-CN', name: '中文（简体）' }],
			aliases: { caret: '＾, ……' },
			disabledHints: {
				caret: '未开启以下扩展功能之一：脚注, ^sup^ 语法, MultiMarkdown 表格扩展',
			},
		});
		assert.match(html, /name="caret"[^>]*disabled/);
		assert.match(html, /未开启以下扩展功能之一：脚注, \^sup\^ 语法, MultiMarkdown 表格扩展/);
		assert.doesNotMatch(html, /name="hash"[^>]*disabled/);
	});

	it('uses the tilde and link rules for added aliases', () => {
		const tilde = withAliases({ '~': ['～', '〜'] });
		expectKeep('5', '〜', tilde);
		expectReplace('〜', '〜', '~~', 1, tilde);
		expectReplace('〜sub', '〜', '~sub~', 4, withFeatures({ sub: true }, tilde));

		const link = withAliases({
			'!': ['！', '¡'],
			'[': ['【', '［'],
		});
		expectKeep('', '¡', link);
		expectReplace('¡', '［', '![', 1, link);
	});
});
