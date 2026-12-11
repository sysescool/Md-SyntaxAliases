export interface AliasSettings {
	enabled: boolean;
	lineStart: boolean;
	inline: boolean;
	table: boolean;
	link: boolean;
	extraMappings: string;
}

export interface TextReplacement {
	from: number;
	to: number;
	insert: string;
	original: string;
}

export const editorCommands = {
	setSettings: 'mdSyntaxAliases.setSettings',
	revert: 'mdSyntaxAliases.revertEditor',
} as const;

export const settingKeys = {
	enabled: 'mdSyntaxAliases.enabled',
	lineStart: 'mdSyntaxAliases.lineStart',
	inline: 'mdSyntaxAliases.inline',
	table: 'mdSyntaxAliases.table',
	link: 'mdSyntaxAliases.link',
	extraMappings: 'mdSyntaxAliases.extraMappings',
} as const;

export const defaultSettings: AliasSettings = {
	enabled: true,
	lineStart: true,
	inline: true,
	table: true,
	link: true,
	extraMappings: '',
};

const ELLIPSIS = '\u2026\u2026';
const SCRIPT_LABEL = /^[\w+\-*/=().,]+$/;
const SCRIPT_LABEL_LIMIT = 40;

const RESERVED = new Set<string>([
	'》',
	'＃',
	'－',
	'＊',
	'＿',
	'｀',
	'＼',
	'｜',
	'～',
	'【',
	'】',
	'（',
	'）',
	'！',
	'＝',
	'＋',
	'￥',
	'¥',
	'·',
	'・',
	'＾',
	'…',
]);

const LABEL_LIMIT = 200;

export function settingsFromStored(values: Record<string, unknown>): AliasSettings {
	const extraMappings = values[settingKeys.extraMappings];
	return {
		enabled: values[settingKeys.enabled] !== false,
		lineStart: values[settingKeys.lineStart] !== false,
		inline: values[settingKeys.inline] !== false,
		table: values[settingKeys.table] !== false,
		link: values[settingKeys.link] !== false,
		extraMappings: typeof extraMappings === 'string' ? extraMappings : '',
	};
}

export function normalizeSettings(value: unknown): AliasSettings {
	if (!value || typeof value !== 'object') return { ...defaultSettings };
	const record = value as Partial<Record<keyof AliasSettings, unknown>>;
	return {
		enabled: record.enabled !== false,
		lineStart: record.lineStart !== false,
		inline: record.inline !== false,
		table: record.table !== false,
		link: record.link !== false,
		extraMappings: typeof record.extraMappings === 'string' ? record.extraMappings : '',
	};
}

export function canEvaluateInsertion(inserted: string): boolean {
	return codePointLength(inserted) === 1 || inserted === ELLIPSIS;
}

export function evaluate(
	doc: string,
	insertPos: number,
	inserted: string,
	settings: AliasSettings,
): TextReplacement | null {
	if (!settings.enabled) return null;
	if (!canEvaluateInsertion(inserted)) return null;
	if (insertPos < 0 || insertPos + inserted.length > doc.length) return null;
	if (doc.slice(insertPos, insertPos + inserted.length) !== inserted) return null;

	if (settings.inline && inserted === '｀') return replaceInserted(insertPos, inserted, '`');
	if (settings.inline && isMiddleDot(inserted)) {
		const dot = convertMiddleDot(doc, insertPos, inserted);
		if (dot) return dot;
	}

	if (isInsideCode(doc, insertPos)) return null;

	if (settings.lineStart) {
		const prefix = linePrefix(doc, insertPos);
		if (inserted === '》' && isMarkPrefix(prefix, '>')) return replaceInserted(insertPos, inserted, '>');
		if (inserted === '＃' && isMarkPrefix(prefix, '#')) return replaceInserted(insertPos, inserted, '#');
		if (inserted === '－' && isMarkPrefix(prefix, '-')) return replaceInserted(insertPos, inserted, '-');
	}

	if (settings.inline) {
		if (inserted === '＊') return replaceInserted(insertPos, inserted, '*');
		if (inserted === '＿') return replaceInserted(insertPos, inserted, '_');
		if (inserted === '＼') return replaceInserted(insertPos, inserted, '\\');
		if (inserted === '＝') return replaceInserted(insertPos, inserted, '=');
		if (inserted === '＋') return replaceInserted(insertPos, inserted, '+');
		if (inserted === '＾') return replaceInserted(insertPos, inserted, '^');
		if (inserted === '～') {
			const paired = convertTildePair(doc, insertPos);
			if (paired) return paired;
			const subscript = convertSubscript(doc, insertPos);
			if (subscript) return subscript;
		}
		if (isYen(inserted)) {
			const yen = convertYen(doc, insertPos, inserted);
			if (yen) return yen;
		}
		const superscript = convertSuperscript(doc, insertPos, inserted);
		if (superscript) return superscript;
	}

	if (settings.table && inserted === '｜') return replaceInserted(insertPos, inserted, '|');

	if (settings.link) {
		if (inserted === '【') {
			const image = convertImageMarker(doc, insertPos);
			if (image) return image;
		}
		if (inserted === '（') {
			const link = convertLinkOpener(doc, insertPos);
			if (link) return link;
		}
		if (inserted === '）') {
			const close = convertLinkCloser(doc, insertPos);
			if (close) return close;
		}
	}

	if (!RESERVED.has(inserted)) {
		const mapped = parseExtraMappings(settings.extraMappings).get(inserted);
		if (mapped !== undefined) return replaceInserted(insertPos, inserted, mapped);
	}

	return null;
}

function codePointLength(text: string): number {
	return [...text].length;
}

function replaceInserted(insertPos: number, inserted: string, insert: string): TextReplacement {
	return {
		from: insertPos,
		to: insertPos + inserted.length,
		insert,
		original: inserted,
	};
}

function linePrefix(doc: string, pos: number): string {
	const lineStart = doc.lastIndexOf('\n', pos - 1) + 1;
	return doc.slice(lineStart, pos).replace(/\r/g, '');
}

function isMarkPrefix(prefix: string, ascii: string): boolean {
	let index = 0;
	while (index < prefix.length && (prefix[index] === ' ' || prefix[index] === '\t')) index += 1;
	while (index < prefix.length && prefix[index] === ascii) index += 1;
	return index === prefix.length;
}

function isMiddleDot(inserted: string): boolean {
	return inserted === '\u00B7' || inserted === '\u30FB';
}

function isYen(inserted: string): boolean {
	return inserted === '\uFFE5' || inserted === '\u00A5';
}

function isDelimiterStart(doc: string, pos: number): boolean {
	if (pos === 0) return true;
	const previous = doc[pos - 1];
	return previous === ' ' || previous === '\t' || previous === '\n' || previous === '\r';
}

function convertMiddleDot(doc: string, insertPos: number, inserted: string): TextReplacement | null {
	const previous = insertPos > 0 ? doc[insertPos - 1] : undefined;
	const closingFence = isClosingFenceLine(doc, insertPos);
	if (isInsideFence(doc, insertPos) && !closingFence) return null;
	// Each dot adds one backtick, so ``` and longer fences (CommonMark allows 3 or more) all work.
	if (previous === '`' || isDelimiterStart(doc, insertPos) || closingFence) return replaceInserted(insertPos, inserted, '`');
	const line = linePrefix(doc, insertPos);
	if (unescapedCharCount(withoutOpeningFence(line), '`') % 2 === 1) return replaceInserted(insertPos, inserted, '`');
	return null;
}

function isClosingFenceLine(doc: string, pos: number): boolean {
	if (!isInsideFence(doc, pos)) return false;
	return /^( {0,3})`*$/.test(linePrefix(doc, pos));
}

function convertYen(doc: string, insertPos: number, inserted: string): TextReplacement | null {
	const previous = insertPos > 0 ? doc[insertPos - 1] : undefined;
	if (previous === '$') return replaceInserted(insertPos, inserted, '$');
	if (isYen(previous || '')) {
		let runStart = insertPos - 1;
		while (runStart > 0 && isYen(doc[runStart - 1])) runStart -= 1;
		if (!isDelimiterStart(doc, runStart)) return null;
		const from = runStart;
		const to = insertPos + inserted.length;
		return {
			from,
			to,
			insert: '$'.repeat(to - from),
			original: doc.slice(from, to),
		};
	}
	if (unescapedCharCount(linePrefix(doc, insertPos), '$') % 2 === 1) return replaceInserted(insertPos, inserted, '$');
	if (isDelimiterStart(doc, insertPos)) return replaceInserted(insertPos, inserted, '$');
	return null;
}

function convertSubscript(doc: string, insertPos: number): TextReplacement | null {
	const lineStart = doc.lastIndexOf('\n', insertPos - 1) + 1;
	const lineBefore = doc.slice(lineStart, insertPos);
	const openRel = findSingleTilde(lineBefore);
	if (openRel < 0) return null;
	const label = lineBefore.slice(openRel + 1);
	if (!isScriptLabel(label)) return null;
	const from = lineStart + openRel;
	const to = insertPos + 1;
	return {
		from,
		to,
		insert: `~${label}~`,
		original: doc.slice(from, to),
	};
}

function findSingleTilde(lineBefore: string): number {
	for (let index = lineBefore.length - 1; index >= 0; index -= 1) {
		const char = lineBefore[index];
		if (char !== '~' && char !== '～') continue;
		const previous = index > 0 ? lineBefore[index - 1] : '';
		const next = lineBefore[index + 1] || '';
		if (previous === '~' || previous === '～' || next === '~' || next === '～') continue;
		return index;
	}
	return -1;
}

function convertSuperscript(doc: string, insertPos: number, inserted: string): TextReplacement | null {
	const closer = superscriptDelimiter(doc, insertPos, inserted);
	if (!closer) return null;
	const lineStart = doc.lastIndexOf('\n', closer.from - 1) + 1;
	const before = doc.slice(lineStart, closer.from);
	const openRel = before.lastIndexOf(ELLIPSIS);
	if (openRel < 0) return null;
	const label = before.slice(openRel + ELLIPSIS.length);
	if (!isScriptLabel(label)) return null;
	const from = lineStart + openRel;
	return {
		from,
		to: closer.to,
		insert: `^${label}^`,
		original: doc.slice(from, closer.to),
	};
}

function superscriptDelimiter(doc: string, insertPos: number, inserted: string): { from: number; to: number } | null {
	if (inserted === ELLIPSIS) return { from: insertPos, to: insertPos + inserted.length };
	if (inserted === '\u2026' && insertPos > 0 && doc[insertPos - 1] === '\u2026') {
		return { from: insertPos - 1, to: insertPos + 1 };
	}
	return null;
}

function isScriptLabel(label: string): boolean {
	return label.length > 0 && label.length <= SCRIPT_LABEL_LIMIT && SCRIPT_LABEL.test(label);
}

function convertTildePair(doc: string, insertPos: number): TextReplacement | null {
	if (insertPos === 0) return null;
	const previous = doc[insertPos - 1];
	if (previous !== '～' && previous !== '~') return null;
	if (previous === '~' && /^( {0,3})~{3,}$/.test(linePrefix(doc, insertPos))) return null;
	return {
		from: insertPos - 1,
		to: insertPos + 1,
		insert: '~~',
		original: doc.slice(insertPos - 1, insertPos + 1),
	};
}

function convertImageMarker(doc: string, insertPos: number): TextReplacement | null {
	if (insertPos === 0) return null;
	const bang = doc[insertPos - 1];
	if (bang !== '！' && bang !== '!') return null;
	const beforeBang = insertPos === 1 ? undefined : doc[insertPos - 2];
	if (!isLineBoundary(beforeBang)) return null;
	return {
		from: insertPos - 1,
		to: insertPos + 1,
		insert: '![',
		original: doc.slice(insertPos - 1, insertPos + 1),
	};
}

function isLineBoundary(char: string | undefined): boolean {
	return char === undefined || char === ' ' || char === '\t' || char === '\n' || char === '\r';
}

function convertLinkOpener(doc: string, insertPos: number): TextReplacement | null {
	if (insertPos === 0) return null;
	const closing = doc[insertPos - 1];
	if (closing !== '】' && closing !== ']') return null;

	const lineStart = doc.lastIndexOf('\n', insertPos - 1) + 1;
	const beforeClosing = doc.slice(lineStart, insertPos - 1);
	let openIndex = -1;
	for (let index = beforeClosing.length - 1; index >= 0; index -= 1) {
		const char = beforeClosing[index];
		if (char === '【' || char === '[') {
			openIndex = index;
			break;
		}
	}
	if (openIndex < 0) return null;

	const label = beforeClosing.slice(openIndex + 1);
	if (label.length > LABEL_LIMIT) return null;

	const from = lineStart + openIndex;
	const to = insertPos + 1;
	return {
		from,
		to,
		insert: `[${label}](`,
		original: doc.slice(from, to),
	};
}

function convertLinkCloser(doc: string, insertPos: number): TextReplacement | null {
	const lineStart = doc.lastIndexOf('\n', insertPos - 1) + 1;
	const lineBefore = doc.slice(lineStart, insertPos);
	const marker = lineBefore.lastIndexOf('](');
	if (marker < 0) return null;
	if (lineBefore.slice(marker + 2).includes(')')) return null;
	return replaceInserted(insertPos, '）', ')');
}

function isInsideCode(doc: string, pos: number): boolean {
	if (isInsideFence(doc, pos)) return true;
	const lineStart = doc.lastIndexOf('\n', pos - 1) + 1;
	const currentLine = doc.slice(lineStart, pos).replace(/\r/g, '');
	return unescapedCharCount(withoutOpeningFence(currentLine), '`') % 2 === 1;
}

function withoutOpeningFence(line: string): string {
	const match = /^( {0,3})(`{3,}|~{3,})/.exec(line);
	if (!match) return line;
	return line.slice(match[0].length);
}

function isInsideFence(doc: string, pos: number): boolean {
	const lines = doc.slice(0, pos).split('\n');
	let open: { char: string; length: number } | null = null;
	for (let index = 0; index < lines.length - 1; index += 1) {
		const marker = fenceMarker(lines[index].replace(/\r$/, ''));
		if (!marker) continue;
		if (!open) {
			open = marker;
			continue;
		}
		if (marker.char === open.char && marker.length >= open.length && marker.rest.trim() === '') {
			open = null;
		}
	}
	return open !== null;
}

function fenceMarker(line: string): { char: string; length: number; rest: string } | null {
	const match = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(line);
	if (!match) return null;
	return { char: match[2][0], length: match[2].length, rest: match[3] };
}

function unescapedCharCount(text: string, marker: string): number {
	let count = 0;
	for (let index = 0; index < text.length; index += 1) {
		if (text[index] !== marker) continue;
		let slashes = 0;
		for (let lookback = index - 1; lookback >= 0 && text[lookback] === '\\'; lookback -= 1) slashes += 1;
		if (slashes % 2 === 0) count += 1;
	}
	return count;
}

function parseExtraMappings(raw: string): Map<string, string> {
	const mappings = new Map<string, string>();
	if (!raw.trim()) return mappings;
	for (const part of raw.split(/[,，]/)) {
		const tokens = part.trim().split(/\s+/);
		if (tokens.length < 2) continue;
		const from = tokens[0];
		const to = tokens.slice(1).join(' ');
		if (codePointLength(from) !== 1 || !to || RESERVED.has(from)) continue;
		mappings.set(from, to);
	}
	return mappings;
}
