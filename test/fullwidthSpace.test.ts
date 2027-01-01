import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AliasSettings, defaultSettings, evaluate, normalizeSettings } from '../src/rules';

const FW = '\u3000';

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

describe('fullwidth spaces in Markdown syntax', () => {
	it('turns the reported heading marker and ideographic space into # and a halfwidth space', () => {
		assert.equal(typeText(`＃${FW}`), '# ');
		assert.equal(typeText(`＃${FW}标题`), '# 标题');
		assert.equal(typeText(`＃＃${FW}二级`), '## 二级');
	});

	it('treats a leading ideographic space as indent before a line-start mark', () => {
		assert.equal(typeText(`${FW}＃${FW}标题`), ' # 标题');
		assert.equal(typeText(`${FW}》${FW}引用`), ' > 引用');
		assert.equal(typeText(`${FW}－${FW}项目`), ' - 项目');
		assert.equal(typeText(`${FW}1。${FW}第一`), ' 1. 第一');
		assert.equal(typeText(`${FW}１．${FW}第一`), ' 1. 第一');
	});

	it('converts the space after quotes, lists, and ordered items', () => {
		assert.equal(typeText(`》${FW}引用`), '> 引用');
		assert.equal(typeText(`》》${FW}嵌套`), '>> 嵌套');
		assert.equal(typeText(`－${FW}项目`), '- 项目');
		assert.equal(typeText(`＊${FW}项目`), '* 项目');
		assert.equal(typeText(`＋${FW}项目`), '+ 项目');
		assert.equal(typeText(`1。${FW}项目`), '1. 项目');
		assert.equal(typeText(`１．${FW}项目`), '1. 项目');
		assert.equal(typeText(`标题\n＝＝＝`), '标题\n===');
		assert.equal(typeText(`＝${FW}`), '= ');
	});

	it('converts an ideographic space after a table pipe', () => {
		assert.equal(typeText(`｜${FW}甲${FW}｜`), '| 甲\u3000|');
		assert.equal(typeText(`|${FW}---${FW}|`), '| --- |');
		assert.equal(typeText(`|${FW}---|`), '| ---|');
	});

	it('leaves an ideographic space in the middle of a sentence', () => {
		assert.equal(typeText(`你好${FW}世界`), `你好${FW}世界`);
		assert.equal(typeText(`第＃${FW}`), `第＃${FW}`);
		assert.equal(typeText(`2024－${FW}`), `2024－${FW}`);
	});

	it('does not convert an ideographic space inside code', () => {
		assert.equal(typeText(`···\n＃${FW}标题\n···`), '```\n＃\u3000标题\n```');
		assert.equal(typeText(`\`＃${FW}\``), '`＃\u3000`');
	});

	it('lets a definition list start after an ideographic indent when deflist is on', () => {
		const deflistOn = normalizeSettings({ features: { deflist: true } });
		assert.equal(typeText(`Term\n${FW}：定义`, deflistOn), 'Term\n :定义');
		assert.equal(typeText(`Term\n：定义`, deflistOn), 'Term\n:定义');
	});
});
