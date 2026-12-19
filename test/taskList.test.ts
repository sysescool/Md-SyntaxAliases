import * as assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AliasSettings, defaultSettings, evaluate } from '../src/rules';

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

function typeAt(doc: string, insertPos: number, inserted: string, settings: AliasSettings = defaultSettings): string {
	const next = doc.slice(0, insertPos) + inserted + doc.slice(insertPos);
	const replacement = evaluate(next, insertPos, inserted, settings);
	if (!replacement) return next;
	return next.slice(0, replacement.from) + replacement.insert + next.slice(replacement.to);
}

describe('task list syntax', () => {
	it('converts the reported fullwidth task checkboxes', () => {
		assert.equal(typeText('- 【 】 任务一\n- 【x】 任务二'), '- [ ] 任务一\n- [x] 任务二');
	});

	it('converts task items typed with Chinese list markers', () => {
		assert.equal(typeText('－ 【 】 任务一\n－ 【x】 任务二'), '- [ ] 任务一\n- [x] 任务二');
		assert.equal(typeText('＊ 【X】 完成'), '* [X] 完成');
		assert.equal(typeText('＋ 【 】 加号'), '+ [ ] 加号');
		assert.equal(typeText('  － 【 】  nested'), '  - [ ]  nested');
	});

	it('accepts mixed ASCII and alias brackets', () => {
		assert.equal(typeText('- 【 ] 混合'), '- [ ] 混合');
		assert.equal(typeText('- [ 】 混合'), '- [ ] 混合');
		assert.equal(typeText('- [x] 已经是半角'), '- [x] 已经是半角');
	});

	it('converts a checkbox after Joplin auto-closes the brackets', () => {
		assert.equal(typeAt('- 【】 任务', '- 【'.length, ' '), '- [ ] 任务');
		assert.equal(typeAt('- 【】 任务', '- 【'.length, 'x'), '- [x] 任务');
		assert.equal(typeAt('- 【】 任务', '- 【'.length, '\u3000'), '- [ ] 任务');
	});

	it('turns a fullwidth x into a task mark', () => {
		assert.equal(typeText('- 【ｘ】 任务'), '- [x] 任务');
		assert.equal(typeText('- 【Ｘ】 任务'), '- [X] 任务');
	});

	it('leaves ordinary brackets and incomplete checkboxes unchanged', () => {
		assert.equal(typeText('【注释】'), '【注释】');
		assert.equal(typeText('- 【文字】'), '- 【文字】');
		assert.equal(typeText('- 【】 空'), '- 【】 空');
		assert.equal(typeText('【 】 不是列表'), '【 】 不是列表');
		assert.equal(typeText('- [y] 不是任务'), '- [y] 不是任务');
	});

	it('does not convert task aliases inside code', () => {
		assert.equal(typeText('···\n- 【 】 任务\n···'), '```\n- 【 】 任务\n```');
		assert.equal(typeText('`- 【x】`'), '`- 【x】`');
	});
});
