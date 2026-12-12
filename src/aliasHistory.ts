export interface AliasSpan {
	from: number;
	to: number;
	original: string;
	converted: string;
}

export interface RangeChange {
	from: number;
	to: number;
	inserted: string;
}

export interface AliasRepair {
	from: number;
	insert: string;
	cursor: number;
	shieldFrom: number;
}

// Undo removed a span that contained the converted mark. Put that span back
// with the character the user typed, and leave the surrounding text in place.
export function repairAliasUndo(before: string, after: string, span: AliasSpan): AliasRepair | null {
	if (after.length > before.length) return null;
	const removed = before.length - after.length;
	let index = 0;
	while (index < after.length && before[index] === after[index]) index += 1;
	const deleted = before.slice(index, index + removed);
	if (before.slice(index + removed) !== after.slice(index)) return null;
	const local = span.from - index;
	if (local < 0 || local + span.converted.length > deleted.length) return null;
	if (deleted.slice(local, local + span.converted.length) !== span.converted) return null;
	const typed = deleted.slice(0, local) + span.original + deleted.slice(local + span.converted.length);
	return {
		from: index,
		insert: typed + after.slice(index),
		cursor: index + local + span.original.length,
		shieldFrom: index + local,
	};
}

export type AliasHistoryFollowup =
	| { action: 'shield'; from: number; to: number; text: string }
	| { action: 'restore'; at: number; text: string }
	| { action: 'clear' };

// History undo/redo reports positions in the document from before the change.
// Only an exact hit on the replacement range is ours: a wider undo must be
// left alone, otherwise a deleted sentence would grow the alias back.
export function aliasHistoryFollowup(
	span: AliasSpan,
	changes: readonly RangeChange[],
	textAt: (from: number, to: number) => string,
): AliasHistoryFollowup {
	for (const change of changes) {
		if (change.from !== span.from || change.to !== span.to) continue;
		if (change.inserted === span.original) {
			const from = span.from;
			return { action: 'shield', from, to: from + span.original.length, text: span.original };
		}
		if (change.inserted === '') {
			const at = span.from;
			if (textAt(at, at + span.original.length) === span.original) {
				return { action: 'shield', from: at, to: at + span.original.length, text: span.original };
			}
			return { action: 'restore', at, text: span.original };
		}
	}
	return { action: 'clear' };
}
