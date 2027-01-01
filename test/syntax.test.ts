import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AliasSettings, defaultSettings, evaluate, normalizeSettings } from '../src/rules';

// Each case types the simplified-Chinese aliases and checks the Markdown
// source. The list follows the Joplin guide, which is CommonMark plus the
// extras and Markdown plugins documented at
// https://joplinapp.org/help/apps/markdown/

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

function expectTyped(input: string, expected: string, settings: AliasSettings = defaultSettings): void {
	assert.equal(typeText(input, settings), expected);
}

// : { } < have no default alias. These four are what the plugins need.
const extended = normalizeSettings({
	aliases: {
		...defaultSettings.aliases,
		':': ['：'],
		'{': ['｛'],
		'}': ['｝'],
		'<': ['＜'],
	},
});

const scriptsOn = normalizeSettings({ features: { sub: true, sup: true } });
const insertOn = normalizeSettings({ features: { insert: true } });
const emojiOn = normalizeSettings({ aliases: extended.aliases, features: { emoji: true } });
const deflistOn = normalizeSettings({ aliases: extended.aliases, features: { deflist: true } });
const supOnly = normalizeSettings({ features: { footnote: false, sup: true, multitable: false } });
const spanOnly = normalizeSettings({ features: { footnote: false, sup: false, multitable: true } });
const caretOff = normalizeSettings({ features: { footnote: false, sup: false, multitable: false } });
const tocOnly = normalizeSettings({
	aliases: { ...defaultSettings.aliases, '{': ['｛'], '}': ['｝'] },
	features: { katex: false, toc: true },
});
const mathOff = normalizeSettings({ features: { katex: false, toc: false } });
const markOff = normalizeSettings({ features: { mark: false } });

describe('CommonMark', () => {
	it('types ATX headings 1 through 6', () => {
		expectTyped('＃ 标题', '# 标题');
		expectTyped('＃＃ 标题', '## 标题');
		expectTyped('＃＃＃ 标题', '### 标题');
		expectTyped('＃＃＃＃ 标题', '#### 标题');
		expectTyped('＃＃＃＃＃ 标题', '##### 标题');
		expectTyped('＃＃＃＃＃＃ 标题', '###### 标题');
	});

	it('types setext headings', () => {
		expectTyped('标题\n＝＝＝', '标题\n===');
		expectTyped('标题\n－－－', '标题\n---');
		expectTyped('标题\n＝＝＝', '标题\n===', markOff);
		expectTyped('文字＝＝高亮＝＝', '文字＝＝高亮＝＝', markOff);
	});

	it('types emphasis and strong emphasis', () => {
		expectTyped('这是一段 ＊斜体＊ 文字', '这是一段 *斜体* 文字');
		expectTyped('这是一段 ＿斜体＿ 文字', '这是一段 _斜体_ 文字');
		expectTyped('这是一段 ＊＊粗体＊＊ 文字', '这是一段 **粗体** 文字');
		expectTyped('这是一段 ＿＿粗体＿＿ 文字', '这是一段 __粗体__ 文字');
		expectTyped('这是一段 ＊＊＊粗斜体＊＊＊ 文字', '这是一段 ***粗斜体*** 文字');
		expectTyped('这是一段 ＿＿＿粗斜体＿＿＿ 文字', '这是一段 ___粗斜体___ 文字');
	});

	it('types block quotes, including a nested quote', () => {
		expectTyped('》 Kent.\n》 Where is the king?', '> Kent.\n> Where is the king?');
		expectTyped('》》 嵌套', '>> 嵌套');
		expectTyped('》 外层\n》》 内层', '> 外层\n>> 内层');
		expectTyped('》 》 嵌套', '> > 嵌套');
		expectTyped('》 ＃ 标题', '> # 标题');
		expectTyped('》 － 项目', '> - 项目');
	});

	it('types bullet lists with -, *, and +', () => {
		expectTyped('－ Milk\n－ Eggs\n  － Heineken', '- Milk\n- Eggs\n  - Heineken');
		expectTyped('＊ Milk\n  ＊ Eggs', '* Milk\n  * Eggs');
		expectTyped('＋ Milk\n  ＋ Eggs', '+ Milk\n  + Eggs');
	});

	it('types ordered lists', () => {
		const typed = [
			'1。 Introduction',
			'2。 Main topic',
			'   1。 First sub-topic',
			'   2。 Second sub-topic',
			'3。 Conclusion',
		].join('\n');
		const expected = [
			'1. Introduction',
			'2. Main topic',
			'   1. First sub-topic',
			'   2. Second sub-topic',
			'3. Conclusion',
		].join('\n');
		expectTyped(typed, expected);
		expectTyped('１． Introduction\n２． Main topic', '1. Introduction\n2. Main topic');
		const chineseNumbers = normalizeSettings({
			aliases: {
				...defaultSettings.aliases,
				'1': ['１', '一'],
				'2': ['２', '二'],
				'3': ['３', '三'],
			},
		});
		expectTyped('一。　第一\n二。　第二\n三。　第三', '1. 第一\n2. 第二\n3. 第三', chineseNumbers);
	});

	it('types inline code', () => {
		expectTyped('这是 ·someJavaScript()·', '这是 `someJavaScript()`');
		expectTyped('这是 ｀someJavaScript()｀', '这是 `someJavaScript()`');
	});

	it('types fenced code blocks, with and without a language', () => {
		expectTyped('···\nfunction hello() {}\n···', '```\nfunction hello() {}\n```');
		expectTyped('···sql\nSELECT * FROM users;\n···', '```sql\nSELECT * FROM users;\n```');
		expectTyped('····\ncode\n····', '````\ncode\n````');
	});

	it('leaves alias marks inside a fenced block unchanged', () => {
		expectTyped('···\n文本＊\n···', '```\n文本＊\n```');
	});

	it('types an indented code block without treating the indent as a fence', () => {
		expectTyped("    Robert'); DROP TABLE students;--", "    Robert'); DROP TABLE students;--");
		expectTyped('    文本＊', '    文本*');
	});

	it('types links, including a title and a link to another note', () => {
		expectTyped('【Joplin】（https://joplinapp.org）', '[Joplin](https://joplinapp.org)');
		expectTyped(
			'【Joplin】（https://joplinapp.org "Joplin project page"）',
			'[Joplin](https://joplinapp.org "Joplin project page")',
		);
		expectTyped(
			'【Link to my note】（:/0b0d62d15e60409dac34f354b6e9e839）',
			'[Link to my note](:/0b0d62d15e60409dac34f354b6e9e839)',
		);
		expectTyped('https://joplinapp.org', 'https://joplinapp.org');
	});

	it('types images', () => {
		expectTyped('！【Joplin icon】（https://git.io/JenGk）', '![Joplin icon](https://git.io/JenGk)');
		expectTyped('！【】（https://git.io/JenGk）', '![](https://git.io/JenGk)');
	});

	it('types thematic breaks', () => {
		expectTyped('＊＊＊', '***');
		expectTyped('－－－', '---');
		expectTyped('＿＿＿', '___');
	});

	it('types a pipe table', () => {
		const typed = [
			'｜ First Header ｜ Second Header ｜',
			'｜ --- ｜ --- ｜',
			'｜ Content Cell ｜ Content Cell ｜',
		].join('\n');
		const expected = [
			'| First Header | Second Header |',
			'| --- | --- |',
			'| Content Cell | Content Cell |',
		].join('\n');
		expectTyped(typed, expected);
	});

	it('keeps a fullwidth hyphen that is not at the start of the separator row', () => {
		expectTyped('｜ －－－ ｜', '| －－－ |');
	});

	it('types table alignment with the default colon alias', () => {
		const typed = '｜ ：--- ｜ ：---： ｜ ---： ｜';
		expectTyped(typed, '| :--- | :---: | ---: |');
		expectTyped(typed, '| :--- | :---: | ---: |', extended);
	});

	it('types backslash escapes and a hard line break', () => {
		expectTyped('文字＼＊文字', '文字\\*文字');
		expectTyped('＼# 不是标题', '\\# 不是标题');
		expectTyped('第一行＼\n第二行', '第一行\\\n第二行');
	});

	it('types a raw HTML tag once a less-than alias is set', () => {
		expectTyped('这是 ＜s>删除</s> 混合 ＊＊Markdown＊＊', '这是 <s>删除</s> 混合 **Markdown**', extended);
	});

	it('types an autolink once a less-than alias is set', () => {
		expectTyped('＜https://joplinapp.org>', '<https://joplinapp.org>', extended);
		expectTyped('＜https://joplinapp.org》', '<https://joplinapp.org>', extended);
		expectTyped('＜fake@example.com》', '<fake@example.com>', extended);
		expectTyped('＜hello》', '<hello》', extended);
	});
});

describe('Joplin extras', () => {
	it('types task list items', () => {
		expectTyped('－ [ ] Milk\n－ [x] Rice\n－ [ ] Eggs', '- [ ] Milk\n- [x] Rice\n- [ ] Eggs');
		expectTyped('－ 【 】 任务一\n－ 【x】 任务二', '- [ ] 任务一\n- [x] 任务二');
	});

	it('types inline and block math', () => {
		expectTyped('￥\\sqrt{3x-1}+(1+x)^2￥', '$\\sqrt{3x-1}+(1+x)^2$');
		expectTyped('￥￥\nf(x) = x\n￥￥', '$$\nf(x) = x\n$$');
	});

	it('types ${toc} from the table-of-contents extension without turning math on', () => {
		expectTyped('￥｛toc｝', '${toc}', tocOnly);
		expectTyped('￥x￥', '￥x￥', tocOnly);
		expectTyped('￥x￥', '￥x￥', mathOff);
		expectTyped('￥｛toc｝', '￥｛toc｝', mathOff);
	});

	it('types a chemical formula inside math', () => {
		expectTyped('￥\\ce{H2O}￥', '$\\ce{H2O}$');
		expectTyped('￥＼ce｛H2O｝￥', '$\\ce{H2O}$', extended);
		expectTyped('￥￥\n\\ce{CO2 + C -> 2 CO}\n￥￥', '$$\n\\ce{CO2 + C -> 2 CO}\n$$');
	});

	it('types a mermaid diagram', () => {
		const typed = '···mermaid\ngraph TD;\nA-->B;\n···';
		expectTyped(typed, '```mermaid\ngraph TD;\nA-->B;\n```');
	});

	it('types ABC notation', () => {
		expectTyped('···abc\nK:F\n···', '```abc\nK:F\n```');
	});

	it('types a fountain screenplay block', () => {
		expectTyped('···fountain\nINT. ROOM - DAY\n···', '```fountain\nINT. ROOM - DAY\n```');
	});

	it('opens a tilde fence and does not rewrite the closing alias inside the block', () => {
		expectTyped('～～～\ncode\n～～～', '~~~\ncode\n～～～');
	});
});

describe('Joplin Markdown plugins', () => {
	it('types highlighted text', () => {
		expectTyped('＝＝marked＝＝', '==marked==');
		expectTyped('＝＝高亮＝＝', '==高亮==');
	});

	it('types inserted text only when ++insert++ is on', () => {
		expectTyped('＋ Milk', '+ Milk');
		expectTyped('＋＋inserted＋＋', '++inserted＋＋');
		expectTyped('＋＋inserted＋＋', '++inserted++', insertOn);
	});

	it('types strikethrough', () => {
		expectTyped('～～删除～～', '~~删除~~');
	});

	it('types subscript and superscript only when those extensions are on', () => {
		expectTyped('H～2～O', 'H～2～O');
		expectTyped('X＾2＾', 'X＾2＾');
		expectTyped('x……2……', 'x……2……');
		expectTyped('H～2～O', 'H~2~O', scriptsOn);
		expectTyped('H～２～O', 'H~２~O', scriptsOn);
		expectTyped('X＾2＾', 'X^2^', scriptsOn);
		expectTyped('X＾２＾', 'X^２^', scriptsOn);
		expectTyped('x……2……', 'x^2^', scriptsOn);
	});

	it('types footnotes without turning superscript on', () => {
		expectTyped('这里有个脚注[＾1]', '这里有个脚注[^1]');
		expectTyped('【＾1】', '[^1]');
		expectTyped('【……1】', '[^1]');
		expectTyped('行内注。＾[写在句子里]', '行内注。^[写在句子里]');
		expectTyped('行内注。＾【写在句子里】', '行内注。^[写在句子里]');
		expectTyped('【＾1】： 脚注', '[^1]: 脚注');
		expectTyped('【……1】： 脚注', '[^1]: 脚注');
		expectTyped('X＾2＾', 'X＾2＾');
	});

	it('types superscript without turning footnotes on', () => {
		expectTyped('X＾2＾', 'X^2^', supOnly);
		expectTyped('x……2……', 'x^2^', supOnly);
		expectTyped('[＾1]', '[＾1]', supOnly);
		expectTyped('＾[注]', '＾[注]', supOnly);
	});

	it('types a rowspan marker only when the multimarkdown table extension is on', () => {
		expectTyped('＾＾', '^^', spanOnly);
		expectTyped('[＾1]', '[＾1]', spanOnly);
		expectTyped('X＾2＾', 'X＾2＾', spanOnly);
		expectTyped('＾＾', '＾＾', caretOff);
		expectTyped('[＾1]', '[＾1]', caretOff);
	});

	it('types footnote references, definitions, and inline footnotes', () => {
		expectTyped('这里有个脚注[＾1]，还有一个[^longnote]。', '这里有个脚注[^1]，还有一个[^longnote]。');
		expectTyped('[^1]： 脚注正文。', '[^1]: 脚注正文。', extended);
		expectTyped('行内注。＾[写在句子里]', '行内注。^[写在句子里]');
	});

	it('types the table-of-contents markers', () => {
		expectTyped('￥｛toc｝', '${toc}', extended);
		expectTyped('[[toc]]', '[[toc]]');
		expectTyped('[toc]', '[toc]');
		expectTyped('[[_toc_]]', '[[_toc_]]');
	});

	it('types a definition list when deflist is on', () => {
		expectTyped('Term 1\n： Definition 1', 'Term 1\n： Definition 1', extended);
		expectTyped('Term 1\n： Definition 1', 'Term 1\n: Definition 1', deflistOn);
	});

	it('types an abbreviation definition', () => {
		expectTyped('＊[HTML]： Hyper Text Markup Language', '*[HTML]: Hyper Text Markup Language', extended);
	});

	it('types emoji shortcodes when markdown emoji is on', () => {
		expectTyped('：smile：', '：smile：', extended);
		expectTyped('：smile：', ':smile:', emojiOn);
		expectTyped('好：smile：啊', '好:smile:啊', emojiOn);
		expectTyped('这有一个表情：joy：', '这有一个表情:joy:', emojiOn);
		expectTyped('这有一个表情：joy：', '这有一个表情：joy：');
	});

	it('types a MultiMarkdown pipe table', () => {
		const typed = [
			'｜ First ｜ Second ｜',
			'｜ --- ｜ --- ｜',
			'｜ 1 ｜ 2 ｜',
			'[Caption]',
		].join('\n');
		const expected = [
			'| First | Second |',
			'| --- | --- |',
			'| 1 | 2 |',
			'[Caption]',
		].join('\n');
		expectTyped(typed, expected);
	});
});
