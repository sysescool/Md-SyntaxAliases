import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	MarkdownFeatureId,
	MarkdownFeatures,
	markdownFeatureIds,
	symbolInputsEnabled,
} from '../src/markdownFeatures';
import { AliasSettings, defaultSettings, evaluate, normalizeSettings } from '../src/rules';

// 十个开关共 2^10 = 1024 种开闭组合。每一种都用同一批输入核对替换结果。
// 期望只取决于真正用到该符号的那些开关，其余开关翻来翻去不该改变结果。

const switchName: Record<MarkdownFeatureId, string> = {
	katex: '数学表达式',
	mark: '高亮',
	footnote: '脚注',
	toc: '目录',
	sub: '下标',
	sup: '上标',
	deflist: '定义列表',
	emoji: 'Emoji',
	insert: '插入',
	multitable: '表格扩展',
};

interface Sample {
	name: string;
	input: string;
	expected: (features: MarkdownFeatures) => string;
}

function typeText(input: string, settings: AliasSettings): string {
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

function settingsFor(features: MarkdownFeatures): AliasSettings {
	return normalizeSettings({
		aliases: {
			...defaultSettings.aliases,
			':': ['：'],
			'{': ['｛'],
			'}': ['｝'],
			'<': ['＜'],
		},
		features,
	});
}

function featuresFrom(assigned: Partial<MarkdownFeatures>, others: boolean): MarkdownFeatures {
	const features = {} as MarkdownFeatures;
	for (const id of markdownFeatureIds) features[id] = others;
	for (const id of markdownFeatureIds) {
		if (typeof assigned[id] === 'boolean') features[id] = assigned[id];
	}
	return features;
}

function groupCombinations(group: readonly MarkdownFeatureId[], others: boolean): MarkdownFeatures[] {
	const count = 1 << group.length;
	const list: MarkdownFeatures[] = [];
	for (let mask = 0; mask < count; mask += 1) {
		const assigned: Partial<MarkdownFeatures> = {};
		group.forEach((id, index) => {
			assigned[id] = (mask & (1 << index)) !== 0;
		});
		list.push(featuresFrom(assigned, others));
	}
	return list;
}

function allCombinations(): MarkdownFeatures[] {
	return groupCombinations(markdownFeatureIds, false);
}

function enabledSwitches(features: MarkdownFeatures): string {
	const on = markdownFeatureIds.filter(id => features[id]).map(id => switchName[id]);
	return on.length ? on.join('、') : '全部关闭';
}

function combinationTitle(features: MarkdownFeatures, group: readonly MarkdownFeatureId[]): string {
	return group.map(id => `${switchName[id]}${features[id] ? '开' : '关'}`).join('，');
}

function check(sample: Sample, features: MarkdownFeatures): void {
	const actual = typeText(sample.input, settingsFor(features));
	assert.equal(
		actual,
		sample.expected(features),
		`${sample.name}\n打开：${enabledSwitches(features)}\n输入：${sample.input}`,
	);
}

function checkAll(samples: readonly Sample[], features: MarkdownFeatures): void {
	for (const sample of samples) check(sample, features);
	assert.equal(symbolInputsEnabled('^', features), features.footnote || features.sup || features.multitable);
	assert.equal(symbolInputsEnabled('$', features), features.katex || features.toc);
	assert.equal(symbolInputsEnabled('{', features), features.katex || features.toc);
	assert.equal(symbolInputsEnabled('}', features), features.katex || features.toc);
	for (const symbol of ['#', '>', '-', '*', '_', '`', '~', '=', '+', '\\', '|', '!', '[', ']', '(', ')', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '.', ':', '<']) {
		assert.equal(symbolInputsEnabled(symbol, features), true, symbol);
	}
}

function pick(flag: boolean, on: string, off: string): string {
	return flag ? on : off;
}

const baseSamples: Sample[] = [
	{ name: '标题', input: '＃ 标题', expected: () => '# 标题' },
	{ name: '引用', input: '》引用', expected: () => '>引用' },
	{ name: '书名号', input: '《三体》', expected: () => '《三体》' },
	{ name: '无序列表', input: '－ 项目', expected: () => '- 项目' },
	{ name: '强调', input: '这是 ＊斜体＊', expected: () => '这是 *斜体*' },
	{ name: '下划线粗体', input: '这是 ＿粗体＿', expected: () => '这是 _粗体_' },
	{ name: '行内代码', input: '这是 ·code·', expected: () => '这是 `code`' },
	{ name: '转义', input: '文字＼＊', expected: () => '文字\\*' },
	{ name: '表格竖线', input: '｜甲｜乙｜', expected: () => '|甲|乙|' },
	{ name: '链接', input: '【Joplin】（https://joplinapp.org）', expected: () => '[Joplin](https://joplinapp.org)' },
	{ name: '图片', input: '！【图】（https://example.com）', expected: () => '![图](https://example.com)' },
	{ name: '有序列表', input: '1。 项目', expected: () => '1. 项目' },
	{ name: '全角有序列表', input: '１． 项目', expected: () => '1. 项目' },
	{ name: '句号', input: '句。', expected: () => '句。' },
	{ name: 'HTML', input: '这是 ＜b>粗</b>', expected: () => '这是 <b>粗</b>' },
	{ name: '任务列表', input: '－ [ ] 牛奶', expected: () => '- [ ] 牛奶' },
	{ name: '全角任务列表', input: '－ 【 】 任务一\n－ 【x】 任务二', expected: () => '- [ ] 任务一\n- [x] 任务二' },
	{
		name: '代码块里的别名',
		input: '···\n＝＝＋＋～～＾＾：：｛｝￥＜\n···',
		expected: () => '```\n＝＝＋＋～～＾＾：：｛｝￥＜\n```',
	},
];

const tildeSamples: Sample[] = [
	{ name: '删除线', input: '～～删除～～', expected: () => '~~删除~~' },
	{ name: '波浪号围栏', input: '～～～\ncode\n～～～', expected: () => '~~~\ncode\n～～～' },
	{ name: '数字区间', input: '5～10', expected: () => '5～10' },
	{ name: '中文之间的波浪号', input: '～你好～', expected: () => '～你好～' },
	{ name: '下标', input: 'H～2～O', expected: features => pick(features.sub, 'H~2~O', 'H～2～O') },
	{ name: '全角下标', input: 'H～２～O', expected: features => pick(features.sub, 'H~２~O', 'H～２～O') },
];

const equalSamples: Sample[] = [
	{ name: 'Setext 标题', input: '标题\n＝＝＝', expected: () => '标题\n===' },
	{
		name: '句中高亮',
		input: '文字＝＝高亮＝＝',
		expected: features => pick(features.mark, '文字==高亮==', '文字＝＝高亮＝＝'),
	},
	{
		name: '行首高亮',
		input: '＝＝高亮＝＝',
		// 行首连续等号和 Setext 标题无法区分，开头两个总会换成 =。
		expected: features => pick(features.mark, '==高亮==', '==高亮＝＝'),
	},
];

const plusSamples: Sample[] = [
	{ name: '行首加号列表', input: '＋ 项目', expected: () => '+ 项目' },
	{
		name: '句中加号',
		input: '文字＋加＋',
		expected: features => pick(features.insert, '文字+加+', '文字＋加＋'),
	},
	{
		name: '插入语法',
		input: '＋＋inserted＋＋',
		// 行首连续加号会先按列表标记换成 +，收尾的一对才看插入开关。
		expected: features => pick(features.insert, '++inserted++', '++inserted＋＋'),
	},
];

const caretSamples: Sample[] = [
	{ name: '脚注引用', input: '[＾1]', expected: features => pick(features.footnote, '[^1]', '[＾1]') },
	{ name: '全角脚注引用', input: '【＾1】', expected: features => pick(features.footnote, '[^1]', '【＾1】') },
	{ name: '省略号脚注引用', input: '【……1】', expected: features => pick(features.footnote, '[^1]', '【……1】') },
	{ name: '行内脚注', input: '＾[注]', expected: features => pick(features.footnote, '^[注]', '＾[注]') },
	{ name: '全角行内脚注', input: '＾【写】', expected: features => pick(features.footnote, '^[写]', '＾【写】') },
	{ name: '省略号行内脚注', input: '……【注】', expected: features => pick(features.footnote, '^[注]', '……【注】') },
	{ name: '上标', input: 'X＾2＾', expected: features => pick(features.sup, 'X^2^', 'X＾2＾') },
	{ name: '省略号上标', input: 'x……2……', expected: features => pick(features.sup, 'x^2^', 'x……2……') },
	{ name: '单独省略号', input: '……', expected: () => '……' },
	{ name: '句中省略号', input: '他说……然后……', expected: () => '他说……然后……' },
	{ name: '表格跨行', input: '＾＾', expected: features => pick(features.multitable, '^^', '＾＾') },
	{ name: '字母后的跨行', input: 'X＾＾', expected: features => pick(features.multitable, 'X^^', 'X＾＾') },
	{
		name: '脚注和上标写在一起',
		input: '注[＾1]和X＾2＾',
		expected: features => `注${pick(features.footnote, '[^1]', '[＾1]')}和${pick(features.sup, 'X^2^', 'X＾2＾')}`,
	},
	{
		name: '全角脚注定义',
		input: '【＾1】： 正文',
		// 冒号紧挨 ] 的别名，脚注开关关着也会换成半角冒号。方括号和脱字符仍看脚注开关。
		expected: features => pick(features.footnote, '[^1]: 正文', '【＾1】: 正文'),
	},
	{
		name: '省略号脚注定义',
		input: '【……1】： 正文',
		expected: features => pick(features.footnote, '[^1]: 正文', '【……1】: 正文'),
	},
];

const mathSamples: Sample[] = [
	{ name: '行内公式', input: '￥x￥', expected: features => pick(features.katex, '$x$', '￥x￥') },
	{
		name: '公式块',
		input: '￥￥\nf\n￥￥',
		expected: features => pick(features.katex, '$$\nf\n$$', '￥￥\nf\n￥￥'),
	},
	{ name: '句中金额', input: '价格￥100', expected: () => '价格￥100' },
	{
		name: '行首目录',
		input: '￥｛toc｝',
		// 数学表达式打开时，$ 先打开公式，花括号按公式里的括号替换，目录开关无关。
		expected: features => pick(features.katex || features.toc, '${toc}', '￥｛toc｝'),
	},
	{
		name: '句中目录',
		input: '文字￥｛toc｝',
		// 句中的 ￥ 不是公式开头。目录打开时，紧跟的花括号仍把 ${toc} 拼出来。
		expected: features => pick(features.toc, '文字${toc}', '文字￥｛toc｝'),
	},
	{
		name: '化学式',
		input: '￥＼ce｛H2O｝￥',
		expected: features => pick(features.katex, '$\\ce{H2O}$', '￥\\ce｛H2O｝￥'),
	},
	{
		name: '公式块里的花括号',
		input: '￥￥\n｛a｝\n￥￥',
		expected: features => pick(features.katex, '$$\n{a}\n$$', '￥￥\n｛a｝\n￥￥'),
	},
	{ name: '普通花括号', input: '文字｛括号｝', expected: () => '文字｛括号｝' },
	{
		name: '美元符后面不是目录',
		input: '￥｛其它｝',
		expected: features => {
			if (features.katex) return '${其它}';
			if (features.toc) return '${其它｝';
			return '￥｛其它｝';
		},
	},
];

const colonSamples: Sample[] = [
	{ name: '表格对齐', input: '｜ ：--- ｜ ---： ｜', expected: () => '| :--- | ---: |' },
	{ name: '链接定义的冒号', input: '[文字]： /url', expected: () => '[文字]: /url' },
	{
		name: '定义列表',
		input: 'Term 1\n： Definition',
		expected: features => pick(features.deflist || features.emoji, 'Term 1\n: Definition', 'Term 1\n： Definition'),
	},
	{
		name: '缩进的定义列表',
		input: '  ： 定义',
		expected: features => pick(features.deflist || features.emoji, '  : 定义', '  ： 定义'),
	},
	{
		name: '行首表情',
		input: '：smile：',
		expected: features => {
			if (features.emoji) return ':smile:';
			if (features.deflist) return ':smile：';
			return '：smile：';
		},
	},
	{
		name: '句中表情',
		input: '好：smile：啊',
		expected: features => pick(features.emoji, '好:smile:啊', '好：smile：啊'),
	},
	{ name: '比例里的冒号', input: '比例：1', expected: features => pick(features.emoji, '比例:1', '比例：1') },
];

const samples: Sample[] = [
	...baseSamples,
	...tildeSamples,
	...equalSamples,
	...plusSamples,
	...caretSamples,
	...mathSamples,
	...colonSamples,
];

function describeGroup(title: string, group: readonly MarkdownFeatureId[], groupSamples: readonly Sample[]): void {
	describe(title, () => {
		for (const others of [false, true]) {
			const backdrop = others ? '其余开关全开' : '其余开关全关';
			describe(backdrop, () => {
				for (const features of groupCombinations(group, others)) {
					it(combinationTitle(features, group), () => {
						checkAll(groupSamples, features);
					});
				}
			});
		}
	});
}

describeGroup('下标开关', ['sub'], tildeSamples);
describeGroup('高亮开关', ['mark'], equalSamples);
describeGroup('插入开关', ['insert'], plusSamples);
describeGroup('脚注、上标、表格扩展', ['footnote', 'sup', 'multitable'], caretSamples);
describeGroup('数学表达式和目录', ['katex', 'toc'], mathSamples);
describeGroup('定义列表和 Emoji', ['deflist', 'emoji'], colonSamples);

describe('十个开关的全部组合', () => {
	it('一共 1024 种，每种都核对基础语法和扩展语法', () => {
		const combinations = allCombinations();
		assert.equal(combinations.length, 1024);
		for (const features of combinations) checkAll(samples, features);
	});
});
