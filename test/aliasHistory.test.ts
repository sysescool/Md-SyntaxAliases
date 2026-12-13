import assert from 'node:assert/strict';
import test from 'node:test';
import { history, isolateHistory, undo } from '@codemirror/commands';
import { EditorState, Transaction } from '@codemirror/state';
import { aliasHistoryFollowup, repairAliasUndo } from '../src/aliasHistory';

test('undo of an alias replacement restores the typed character before earlier text', () => {
	let state = EditorState.create({ extensions: [history()] });
	const dispatch = (tr: { state: EditorState }) => {
		state = tr.state;
	};
	state = state.update({
		changes: { from: 0, insert: '1' },
		annotations: Transaction.userEvent.of('input.type'),
	}).state;
	state = state.update({
		changes: { from: 1, insert: '。' },
		annotations: Transaction.userEvent.of('input.type.compose'),
	}).state;
	state = state.update({
		changes: { from: 1, to: 2, insert: '.' },
		annotations: [Transaction.userEvent.of('input.alias'), isolateHistory.of('full')],
	}).state;

	assert.equal(state.doc.toString(), '1.');
	assert.equal(undo({ state, dispatch }), true);
	assert.equal(state.doc.toString(), '1。');
	assert.equal(undo({ state, dispatch }), true);
	assert.equal(state.doc.toString(), '');
});

test('exact undo that brings the alias back is shielded', () => {
	const follow = aliasHistoryFollowup(
		{ from: 1, to: 2, original: '。', converted: '.' },
		[{ from: 1, to: 2, inserted: '。' }],
		() => '',
	);
	assert.deepEqual(follow, { action: 'shield', from: 1, to: 2, text: '。' });
});

test('exact undo that deletes only the converted mark asks to put the alias back', () => {
	const follow = aliasHistoryFollowup(
		{ from: 1, to: 2, original: '。', converted: '.' },
		[{ from: 1, to: 2, inserted: '' }],
		() => '1',
	);
	assert.deepEqual(follow, { action: 'restore', at: 1, text: '。' });
});

test('undo that deletes 1. is repaired to 1。', () => {
	const repair = repairAliasUndo('1.', '', { from: 1, to: 2, original: '。', converted: '.' });
	assert.deepEqual(repair, { from: 0, insert: '1。', cursor: 2, shieldFrom: 1 });
});

test('undo that deletes only the dot is repaired by putting the typed mark back', () => {
	const repair = repairAliasUndo('1.', '1', { from: 1, to: 2, original: '。', converted: '.' });
	assert.deepEqual(repair, { from: 1, insert: '。', cursor: 2, shieldFrom: 1 });
});

test('a wider undo is not treated as the alias replacement', () => {
	const follow = aliasHistoryFollowup(
		{ from: 1, to: 2, original: '。', converted: '.' },
		[{ from: 0, to: 2, inserted: '' }],
		() => '',
	);
	assert.deepEqual(follow, { action: 'clear' });
});
