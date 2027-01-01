import { defaultMarkdownFeatures, defaultTableEditing, MarkdownFeatures, normalizeFeatures, normalizeTableEditing } from './markdownFeatures';
import { languageProfile } from './profileRegistry';
import { LanguageProfile, aliasSettingKey, defaultDelayMs, settingKeys, syntaxSymbols } from './symbols';

export interface AliasSettings {
	aliases: Record<string, string[]>;
	delayMs: number;
	features: MarkdownFeatures;
	/** Joplin「Markdown 编辑器：交互式表格编辑」。对齐冒号的替换不依赖这个开关。 */
	tableEditing: boolean;
}

export interface TextReplacement {
	from: number;
	to: number;
	insert: string;
	original: string;
	/** Cursor offset inside `insert`. Present when an auto-closed bracket stays around the caret. */
	cursor?: number;
	openerFrom?: number;
	opener?: string;
	closer?: string;
}

export const editorCommands = {
	setSettings: 'mdSyntaxAliases.setSettings',
	revert: 'mdSyntaxAliases.revertEditor',
} as const;

const ELLIPSIS = '\u2026\u2026';
const FULLWIDTH_GRAVE = '\uFF40';
const IDEOGRAPHIC_SPACE = '\u3000';
const SCRIPT_LABEL = /^[\w+\-*/=().,]+$/;
const SCRIPT_LABEL_LIMIT = 40;
const LABEL_LIMIT = 200;
const DIRECT_SYMBOLS = new Set(['*', '_', '\\', '|', '<']);

export function sanitizeAliasList(parts: readonly string[], symbol: string): string[] {
	const aliases: string[] = [];
	const seen = new Set<string>();
	for (const part of parts) {
		const token = part.trim();
		if (!token || token === symbol || seen.has(token)) continue;
		seen.add(token);
		aliases.push(token);
	}
	return aliases;
}

export function parseAliasList(raw: string, symbol: string): string[] {
	if (!raw.trim()) return [];
	return sanitizeAliasList(raw.split(/[,，]/), symbol);
}

export function formatAliasList(aliases: readonly string[]): string {
	return aliases.join(', ');
}

export function resolveAliases(lists: Record<string, string[]>): Record<string, string[]> {
	const claimed = new Set<string>();
	const resolved: Record<string, string[]> = {};
	for (const spec of syntaxSymbols) {
		const kept: string[] = [];
		for (const alias of lists[spec.symbol] ?? []) {
			if (claimed.has(alias)) continue;
			claimed.add(alias);
			kept.push(alias);
		}
		resolved[spec.symbol] = kept;
	}
	return resolved;
}

export function aliasesFromProfile(profile: LanguageProfile): Record<string, string[]> {
	const lists: Record<string, string[]> = {};
	for (const spec of syntaxSymbols) {
		lists[spec.symbol] = sanitizeAliasList(profile.aliases[spec.symbol] ?? [], spec.symbol);
	}
	return resolveAliases(lists);
}

const zhCN = languageProfile('zh-CN');
if (!zhCN) throw new Error('Md Syntax Aliases: missing zh-CN profile');

export const defaultSettings: AliasSettings = {
	aliases: aliasesFromProfile(zhCN),
	delayMs: defaultDelayMs,
	features: defaultMarkdownFeatures,
	tableEditing: defaultTableEditing,
};

export function normalizeDelay(value: unknown): number {
	const number = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
	if (!Number.isFinite(number) || number < 0) return defaultDelayMs;
	return Math.round(number);
}

export function settingsFromStored(values: Record<string, unknown>, features?: MarkdownFeatures, tableEditing?: boolean): AliasSettings {
	const lists: Record<string, string[]> = {};
	for (const spec of syntaxSymbols) {
		const key = aliasSettingKey(spec.id);
		if (!Object.prototype.hasOwnProperty.call(values, key) || values[key] === undefined) {
			lists[spec.symbol] = [...defaultSettings.aliases[spec.symbol]];
			continue;
		}
		const raw = values[key];
		lists[spec.symbol] = parseAliasList(typeof raw === 'string' ? raw : '', spec.symbol);
	}
	return {
		aliases: resolveAliases(lists),
		delayMs: readDelay(values),
		features: features ?? defaultMarkdownFeatures,
		tableEditing: normalizeTableEditing(tableEditing),
	};
}

function readDelay(values: Record<string, unknown>): number {
	if (!Object.prototype.hasOwnProperty.call(values, settingKeys.delay) || values[settingKeys.delay] === undefined) {
		return defaultDelayMs;
	}
	return normalizeDelay(values[settingKeys.delay]);
}

export function normalizeSettings(value: unknown): AliasSettings {
	if (!value || typeof value !== 'object') return copySettings(defaultSettings);
	const record = value as { aliases?: unknown; delayMs?: unknown; features?: unknown; tableEditing?: unknown };
	const features = normalizeFeatures(record.features);
	const delayMs = normalizeDelay(record.delayMs);
	const tableEditing = normalizeTableEditing(record.tableEditing);
	if (!record.aliases || typeof record.aliases !== 'object') return { ...copySettings(defaultSettings), delayMs, features, tableEditing };
	const lists: Record<string, string[]> = {};
	for (const spec of syntaxSymbols) {
		const raw = (record.aliases as Record<string, unknown>)[spec.symbol];
		if (Array.isArray(raw)) {
			lists[spec.symbol] = sanitizeAliasList(raw.filter((item): item is string => typeof item === 'string'), spec.symbol);
		} else if (typeof raw === 'string') {
			lists[spec.symbol] = parseAliasList(raw, spec.symbol);
		} else if (raw === undefined) {
			lists[spec.symbol] = [...defaultSettings.aliases[spec.symbol]];
		} else {
			lists[spec.symbol] = [];
		}
	}
	return { aliases: resolveAliases(lists), delayMs, features, tableEditing };
}

export function canEvaluateInsertion(inserted: string): boolean {
	return codePointLength(inserted) === 1 || inserted === ELLIPSIS;
}

export function canEvaluateTyped(inserted: string, settings: AliasSettings): boolean {
	if (!inserted) return false;
	if (canEvaluateInsertion(inserted)) return true;
	if (inserted.length === 2 && autoClosing(inserted[0]) === inserted[1]) return true;
	return isConfiguredAlias(settings, inserted);
}

// Same pairing table CodeMirror uses, plus the fullwidth brackets Joplin adds.
// A character missing from the table closes as the next code point, so （ closes as ）.
const definedClosing = '()[]{}<>«»»«［］｛｝';
const autoPairMiddleLimit = 80;

export function autoClosing(open: string): string {
	if (open.length !== 1) return '';
	const code = open.charCodeAt(0);
	for (let index = 0; index < definedClosing.length; index += 2) {
		if (definedClosing.charCodeAt(index) === code) return definedClosing.charAt(index + 1);
	}
	return String.fromCharCode(code < 128 ? code : code + 1);
}

export function evaluateTyped(doc: string, from: number, inserted: string, settings: AliasSettings): TextReplacement | null {
	if (canEvaluateInsertion(inserted)) return evaluate(doc, from, inserted, settings);
	const converted = evaluate(doc, from, inserted, settings);
	if (converted) return converted;
	if (inserted.length !== 2 || autoClosing(inserted[0]) !== inserted[1]) return null;
	return evaluateOpener(doc, from, inserted[0], inserted[1], settings);
}

export function evaluateOpener(
	doc: string,
	openerFrom: number,
	open: string,
	close: string,
	settings: AliasSettings,
): TextReplacement | null {
	if (doc.slice(openerFrom, openerFrom + open.length) !== open) return null;
	const spec = evaluate(doc, openerFrom, open, settings);
	if (!spec) return null;
	const folded = foldCloser(doc, spec, close, settings);
	return { ...folded, openerFrom, opener: open, closer: close };
}

function foldCloser(doc: string, spec: TextReplacement, close: string, settings: AliasSettings): TextReplacement {
	const untouched = { ...spec, cursor: spec.insert.length };
	const limit = Math.min(doc.length, spec.to + autoPairMiddleLimit);
	const closeAt = doc.indexOf(close, spec.to);
	if (closeAt < 0 || closeAt + close.length > limit) return untouched;
	const middle = doc.slice(spec.to, closeAt);
	if (middle.includes('\n') || middle.includes('\r')) return untouched;

	const nextDoc = doc.slice(0, spec.from) + spec.insert + middle + doc.slice(closeAt);
	const closePos = spec.from + spec.insert.length + middle.length;
	const closeSpec = evaluate(nextDoc, closePos, close, settings);
	if (!closeSpec || closeSpec.from !== closePos || closeSpec.to !== closePos + close.length) return untouched;
	return {
		from: spec.from,
		to: closeAt + close.length,
		insert: spec.insert + middle + closeSpec.insert,
		original: doc.slice(spec.from, closeAt + close.length),
		cursor: spec.insert.length + middle.length,
	};
}

export function evaluate(
	doc: string,
	insertPos: number,
	inserted: string,
	settings: AliasSettings,
): TextReplacement | null {
	if (insertPos < 0 || insertPos + inserted.length > doc.length) return null;
	if (doc.slice(insertPos, insertPos + inserted.length) !== inserted) return null;

	const match = matchCompletedAlias(doc, insertPos, inserted, settings);
	if (!match && !canEvaluateInsertion(inserted)) return null;

	const at = match ? match.from : insertPos;
	const token = match ? match.alias : inserted;
	const symbol = match ? match.symbol : null;
	if (symbol === '`' && inserted === FULLWIDTH_GRAVE) return replaceInserted(insertPos, inserted, '`');
	if (symbol === '`') {
		const dot = convertMiddleDot(doc, at, token);
		if (dot) return dot;
	}

	if (isInsideCode(doc, at)) return null;

	if (inserted === IDEOGRAPHIC_SPACE) {
		const task = convertTaskCheckbox(doc, insertPos, inserted, settings);
		if (task) return task;
		const ordered = convertOrderedListAfterSpace(doc, insertPos, inserted, settings);
		if (ordered) return ordered;
		return convertIdeographicSpace(doc, insertPos, inserted);
	}

	if (inserted === ' ' || inserted === 'x' || inserted === 'X' || inserted === 'ｘ' || inserted === 'Ｘ') {
		const task = convertTaskCheckbox(doc, insertPos, inserted, settings);
		if (task) return task;
		if (inserted === ' ') {
			const ordered = convertOrderedListAfterSpace(doc, insertPos, inserted, settings);
			if (ordered) return ordered;
		}
	}

	if ((inserted === ELLIPSIS || inserted === '\u2026') && ellipsisOwnedByCaret(settings.aliases)) {
		if (settings.features.footnote) {
			const footnote = convertEllipsisFootnote(doc, insertPos, inserted, settings.aliases['['] ?? []);
			if (footnote) return footnote;
		}
		if (!settings.features.sup) return null;
		return convertSuperscript(doc, insertPos, inserted);
	}

	if (!symbol) {
		if (inserted === '-') {
			const aligned = convertAlignmentColon(doc, insertPos, inserted, settings);
			if (aligned) return aligned;
		}
		if (inserted === '[' && settings.features.footnote) {
			const inline = convertInlineFootnote(doc, insertPos, inserted, settings.aliases['^'] ?? []);
			if (inline) return inline;
		}
		if (inserted === ']') {
			const task = convertTaskCheckbox(doc, insertPos, inserted, settings);
			if (task) return task;
		}
		if (inserted === '.') return convertOrderedListMarker(doc, insertPos, inserted, settings);
		if (inserted === '>') {
			const autolink = convertAutolinkCloser(doc, insertPos, inserted, settings);
			if (autolink) return autolink;
		}
		return null;
	}

	if (symbol === '#') {
		if (isMarkPrefix(linePrefix(doc, at), '#')) return replaceInserted(at, token, '#');
		return null;
	}

	if (symbol === '>') {
		if (isMarkPrefix(linePrefix(doc, at), '>')) return replaceInserted(at, token, '>');
		return convertAutolinkCloser(doc, at, token, settings);
	}

	if (symbol === '-') {
		const aligned = convertAlignmentColon(doc, at, token, settings);
		if (aligned) return aligned;
		if (isMarkPrefix(linePrefix(doc, at), '-')) return replaceInserted(at, token, '-');
		return null;
	}

	if (symbol === '=') {
		if (settings.features.mark || isMarkPrefix(linePrefix(doc, at), '=')) return replaceInserted(at, token, '=');
		return null;
	}

	if (symbol === '+') {
		if (settings.features.insert || isMarkPrefix(linePrefix(doc, at), '+')) return replaceInserted(at, token, '+');
		return null;
	}

	if (symbol === ':') return convertColon(doc, at, token, settings);

	if (symbol === '{' || symbol === '}') return convertBrace(doc, at, token, symbol, settings);

	if (symbol === '.') return convertOrderedListMarker(doc, at, token, settings);
	if (symbol !== null && symbol >= '0' && symbol <= '9') return null;

	if (DIRECT_SYMBOLS.has(symbol)) return replaceInserted(at, token, symbol);

	if (symbol === '~') {
		const tildeAliases = settings.aliases['~'] ?? [];
		const paired = convertTildePair(doc, at, token, tildeAliases);
		if (paired) return paired;
		if (!settings.features.sub) return null;
		return convertSubscript(doc, at, token, tildeAliases);
	}

	if (symbol === '$') {
		if (!settings.features.katex) return null;
		return convertYen(doc, at, token, settings.aliases['$'] ?? []);
	}
	if (symbol === '^') return convertCaret(doc, at, token, settings);
	if (symbol === '[') {
		const image = convertImageMarker(doc, at, token, settings.aliases['!'] ?? []);
		if (image) return image;
		const task = convertTaskCheckbox(doc, insertPos, inserted, settings);
		if (task) return task;
		if (!settings.features.footnote) return null;
		return convertInlineFootnote(doc, at, token, settings.aliases['^'] ?? []);
	}
	if (symbol === ']') {
		const task = convertTaskCheckbox(doc, insertPos, inserted, settings);
		if (task) return task;
		if (settings.features.footnote && closesFootnote(doc, at)) return replaceInserted(at, token, ']');
		return null;
	}
	if (symbol === '(') return convertLinkOpener(doc, at, token, settings.aliases['['] ?? [], settings.aliases[']'] ?? []);
	if (symbol === ')') return convertLinkCloser(doc, at, token);
	return null;
}

function copySettings(settings: AliasSettings): AliasSettings {
	const lists: Record<string, string[]> = {};
	for (const spec of syntaxSymbols) lists[spec.symbol] = [...(settings.aliases[spec.symbol] ?? [])];
	return { aliases: resolveAliases(lists), delayMs: settings.delayMs, features: { ...settings.features }, tableEditing: settings.tableEditing };
}

function symbolForAlias(settings: AliasSettings, inserted: string): string | null {
	for (const spec of syntaxSymbols) {
		if ((settings.aliases[spec.symbol] ?? []).includes(inserted)) return spec.symbol;
	}
	return null;
}

function isConfiguredAlias(settings: AliasSettings, inserted: string): boolean {
	return symbolForAlias(settings, inserted) !== null;
}

interface AliasMatch {
	symbol: string;
	alias: string;
	from: number;
}

function matchCompletedAlias(doc: string, insertPos: number, inserted: string, settings: AliasSettings): AliasMatch | null {
	const end = insertPos + inserted.length;
	let best: AliasMatch | null = null;
	for (const spec of syntaxSymbols) {
		for (const alias of settings.aliases[spec.symbol] ?? []) {
			if (!alias || alias.length > end) continue;
			const from = end - alias.length;
			if (from > insertPos) continue;
			if (doc.slice(from, end) !== alias) continue;
			if (!best || alias.length > best.alias.length) best = { symbol: spec.symbol, alias, from };
		}
	}
	return best;
}

function ellipsisOwnedByCaret(aliases: Record<string, string[]>): boolean {
	const list = aliases['^'] ?? [];
	return list.includes(ELLIPSIS) || list.includes('\u2026');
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

function isMarkdownSpace(char: string): boolean {
	return char === ' ' || char === '\t' || char === IDEOGRAPHIC_SPACE;
}

function isMarkdownSpaceRun(text: string): boolean {
	for (const char of text) {
		if (!isMarkdownSpace(char)) return false;
	}
	return true;
}

function skipMarkdownSpaces(text: string, start = 0): number {
	let index = start;
	while (index < text.length && isMarkdownSpace(text[index])) index += 1;
	return index;
}

function convertIdeographicSpace(doc: string, insertPos: number, inserted: string): TextReplacement | null {
	if (!isSyntacticSpacePosition(doc, insertPos)) return null;
	return replaceInserted(insertPos, inserted, ' ');
}

function isSyntacticSpacePosition(doc: string, pos: number): boolean {
	const prefix = linePrefix(doc, pos);
	const body = prefix.slice(skipBlockQuotePrefix(prefix));
	if (isMarkdownSpaceRun(body)) return true;
	let index = skipMarkdownSpaces(body);
	if (index >= body.length) return true;

	const mark = body[index];
	if (mark === '#' || mark === '>' || mark === '-' || mark === '*' || mark === '+' || mark === '=') {
		while (index < body.length && body[index] === mark) index += 1;
		return skipMarkdownSpaces(body, index) === body.length;
	}

	const digitsStart = index;
	while (index < body.length && body[index] >= '0' && body[index] <= '9') index += 1;
	const digits = index - digitsStart;
	if (digits >= 1 && digits <= 9 && body[index] === '.') {
		return skipMarkdownSpaces(body, index + 1) === body.length;
	}

	if (!body.includes('|')) return false;
	const cell = body.slice(body.lastIndexOf('|') + 1);
	return /^[ \t\u3000\-:]*$/.test(cell);
}

function orderedListDigitValue(char: string, settings: AliasSettings): string | null {
	if (char >= '0' && char <= '9') return char;
	for (let digit = 0; digit <= 9; digit += 1) {
		const symbol = String(digit);
		if ((settings.aliases[symbol] ?? []).includes(char)) return symbol;
	}
	return null;
}

function orderedListMarker(prefix: string, settings: AliasSettings): { digits: string; ascii: string } | null {
	const body = prefix.slice(skipBlockQuotePrefix(prefix));
	const digits = body.slice(skipMarkdownSpaces(body));
	if (digits.length < 1 || digits.length > 9) return null;
	let ascii = '';
	for (const char of digits) {
		const value = orderedListDigitValue(char, settings);
		if (!value) return null;
		ascii += value;
	}
	return { digits, ascii };
}

function convertOrderedListMarker(doc: string, insertPos: number, inserted: string, settings: AliasSettings): TextReplacement | null {
	const marker = orderedListMarker(linePrefix(doc, insertPos), settings);
	if (!marker) return null;
	if (marker.ascii !== marker.digits || inserted === '.') return null;
	return replaceInserted(insertPos, inserted, '.');
}

function isOrderedListPeriod(char: string, settings: AliasSettings): boolean {
	return char === '.' || (settings.aliases['.'] ?? []).includes(char);
}

function convertOrderedListAfterSpace(
	doc: string,
	insertPos: number,
	inserted: string,
	settings: AliasSettings,
): TextReplacement | null {
	const prefix = linePrefix(doc, insertPos);
	if (prefix.length < 2) return null;
	const period = prefix[prefix.length - 1];
	if (!isOrderedListPeriod(period, settings)) return null;
	const marker = orderedListMarker(prefix.slice(0, -1), settings);
	if (!marker) return null;
	if (marker.ascii === marker.digits && period === '.') return null;
	return {
		from: insertPos - marker.digits.length - 1,
		to: insertPos + inserted.length,
		insert: `${marker.ascii}. `,
		original: marker.digits + period + inserted,
	};
}

function skipBlockQuotePrefix(prefix: string): number {
	let index = 0;
	let consumed = false;
	while (index < prefix.length) {
		let look = index;
		while (look < prefix.length && isMarkdownSpace(prefix[look])) look += 1;
		if (look >= prefix.length || prefix[look] !== '>') return consumed ? index : 0;
		look += 1;
		if (look < prefix.length && isMarkdownSpace(prefix[look])) look += 1;
		index = look;
		consumed = true;
	}
	return index;
}

function isMarkPrefix(prefix: string, ascii: string): boolean {
	const body = prefix.slice(skipBlockQuotePrefix(prefix));
	let index = skipMarkdownSpaces(body);
	while (index < body.length && body[index] === ascii) index += 1;
	return index === body.length;
}

function closesAutolink(doc: string, pos: number): boolean {
	const lineStart = doc.lastIndexOf('\n', pos - 1) + 1;
	const before = doc.slice(lineStart, pos).replace(/\r/g, '');
	const open = before.lastIndexOf('<');
	if (open < 0) return false;
	const inner = before.slice(open + 1);
	if (!inner || inner.includes('>') || inner.includes('<')) return false;
	return isAutolinkDestination(inner);
}

function convertAutolinkCloser(
	doc: string,
	insertPos: number,
	inserted: string,
	settings: AliasSettings,
): TextReplacement | null {
	if (inserted === '>' || !closesAutolink(doc, insertPos)) return null;
	if (!(settings.aliases['>'] ?? []).includes(inserted)) return null;
	return replaceInserted(insertPos, inserted, '>');
}

function isAutolinkDestination(text: string): boolean {
	return isUriAutolink(text) || isEmailAutolink(text);
}

function isUriAutolink(text: string): boolean {
	const match = /^([A-Za-z][A-Za-z0-9+.-]{1,31}):([^\s<>]*)$/.exec(text);
	if (!match) return false;
	for (const char of match[2]) {
		const code = char.charCodeAt(0);
		if (code < 32 || code === 127) return false;
	}
	return true;
}

function isEmailAutolink(text: string): boolean {
	return /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/.test(text);
}

function isDelimiterStart(doc: string, pos: number): boolean {
	if (pos === 0) return true;
	const previous = doc[pos - 1];
	return isMarkdownSpace(previous) || previous === '\n' || previous === '\r';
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

function convertYen(doc: string, insertPos: number, inserted: string, dollarAliases: readonly string[]): TextReplacement | null {
	const previous = insertPos > 0 ? doc[insertPos - 1] : undefined;
	if (previous === '$') return replaceInserted(insertPos, inserted, '$');
	if (previous && dollarAliases.includes(previous)) {
		let runStart = insertPos - 1;
		while (runStart > 0 && dollarAliases.includes(doc[runStart - 1])) runStart -= 1;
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

function isTildeChar(char: string, tildeAliases: readonly string[]): boolean {
	return char === '~' || tildeAliases.includes(char);
}

function convertSubscript(doc: string, insertPos: number, inserted: string, tildeAliases: readonly string[]): TextReplacement | null {
	const lineStart = doc.lastIndexOf('\n', insertPos - 1) + 1;
	const lineBefore = doc.slice(lineStart, insertPos);
	const openRel = findSingleTilde(lineBefore, tildeAliases);
	if (openRel < 0) return null;
	const label = lineBefore.slice(openRel + 1);
	if (!isScriptLabel(label)) return null;
	const from = lineStart + openRel;
	const to = insertPos + inserted.length;
	return {
		from,
		to,
		insert: `~${label}~`,
		original: doc.slice(from, to),
	};
}

function findSingleTilde(lineBefore: string, tildeAliases: readonly string[]): number {
	for (let index = lineBefore.length - 1; index >= 0; index -= 1) {
		const char = lineBefore[index];
		if (!isTildeChar(char, tildeAliases)) continue;
		const previous = index > 0 ? lineBefore[index - 1] : '';
		const next = lineBefore[index + 1] || '';
		if (isTildeChar(previous, tildeAliases) || isTildeChar(next, tildeAliases)) continue;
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
	if (label.length === 0 || label.length > SCRIPT_LABEL_LIMIT) return false;
	// 全角数字、字母和公式符号先折成半角再判断，替换时仍保留用户打出的字符。
	return SCRIPT_LABEL.test(label.normalize('NFKC'));
}

function convertTildePair(doc: string, insertPos: number, inserted: string, tildeAliases: readonly string[]): TextReplacement | null {
	if (insertPos === 0) return null;
	const previous = doc[insertPos - 1];
	if (!isTildeChar(previous, tildeAliases)) return null;
	if (previous === '~' && /^( {0,3})~{3,}$/.test(linePrefix(doc, insertPos))) return null;
	const from = insertPos - 1;
	const to = insertPos + inserted.length;
	return {
		from,
		to,
		insert: '~~',
		original: doc.slice(from, to),
	};
}

function convertTaskCheckbox(
	doc: string,
	insertPos: number,
	_inserted: string,
	settings: AliasSettings,
): TextReplacement | null {
	const lineStart = doc.lastIndexOf('\n', insertPos - 1) + 1;
	let lineEnd = doc.indexOf('\n', insertPos);
	if (lineEnd < 0) lineEnd = doc.length;
	const line = doc.slice(lineStart, lineEnd).replace(/\r/g, '');
	const openAliases = settings.aliases['['] ?? [];
	const closeAliases = settings.aliases[']'] ?? [];

	let index = skipMarkdownSpaces(line, skipBlockQuotePrefix(line));
	if (index >= line.length) return null;
	const marker = line[index];
	if (marker !== '-' && marker !== '*' && marker !== '+') return null;
	index += 1;
	const afterMarker = skipMarkdownSpaces(line, index);
	if (afterMarker === index) return null;
	index = afterMarker;
	if (index >= line.length) return null;

	const opener = line[index];
	if (opener !== '[' && !openAliases.includes(opener)) return null;
	const openerAt = index;
	index += 1;
	if (index >= line.length) return null;

	const mark = taskMark(line[index]);
	if (!mark) return null;
	index += 1;
	if (index >= line.length) return null;
	const closer = line[index];
	if (closer !== ']' && !closeAliases.includes(closer)) return null;
	const closerAt = index;

	const insertedAt = insertPos - lineStart;
	if (insertedAt < openerAt || insertedAt > closerAt) return null;

	return {
		from: lineStart + openerAt,
		to: lineStart + closerAt + closer.length,
		insert: `[${mark}]`,
		original: doc.slice(lineStart + openerAt, lineStart + closerAt + closer.length),
	};
}

function taskMark(char: string): string | null {
	if (char === ' ' || char === IDEOGRAPHIC_SPACE) return ' ';
	if (char === 'x' || char === 'ｘ') return 'x';
	if (char === 'X' || char === 'Ｘ') return 'X';
	return null;
}

function convertImageMarker(doc: string, insertPos: number, inserted: string, bangAliases: readonly string[]): TextReplacement | null {
	if (insertPos === 0) return null;
	const bang = doc[insertPos - 1];
	if (bang !== '!' && !bangAliases.includes(bang)) return null;
	const bangAt = insertPos - 1;
	const beforeBang = bangAt === 0 ? undefined : doc[bangAt - 1];
	if (!isLineBoundary(beforeBang) && skipBlockQuotePrefix(linePrefix(doc, bangAt)) !== linePrefix(doc, bangAt).length) return null;
	const from = insertPos - 1;
	const to = insertPos + inserted.length;
	return {
		from,
		to,
		insert: '![',
		original: doc.slice(from, to),
	};
}

function isLineBoundary(char: string | undefined): boolean {
	return char === undefined || isMarkdownSpace(char) || char === '\n' || char === '\r';
}

function convertLinkOpener(
	doc: string,
	insertPos: number,
	inserted: string,
	openAliases: readonly string[],
	closeAliases: readonly string[],
): TextReplacement | null {
	if (insertPos === 0) return null;
	const closing = doc[insertPos - 1];
	if (closing !== ']' && !closeAliases.includes(closing)) return null;

	const lineStart = doc.lastIndexOf('\n', insertPos - 1) + 1;
	const beforeClosing = doc.slice(lineStart, insertPos - 1);
	let openIndex = -1;
	for (let index = beforeClosing.length - 1; index >= 0; index -= 1) {
		const char = beforeClosing[index];
		if (char === '[' || openAliases.includes(char)) {
			openIndex = index;
			break;
		}
	}
	if (openIndex < 0) return null;

	const label = beforeClosing.slice(openIndex + 1);
	if (label.length > LABEL_LIMIT) return null;

	const from = lineStart + openIndex;
	const to = insertPos + inserted.length;
	return {
		from,
		to,
		insert: `[${label}](`,
		original: doc.slice(from, to),
	};
}

function convertLinkCloser(doc: string, insertPos: number, inserted: string): TextReplacement | null {
	const lineStart = doc.lastIndexOf('\n', insertPos - 1) + 1;
	const lineBefore = doc.slice(lineStart, insertPos);
	const marker = lineBefore.lastIndexOf('](');
	if (marker < 0) return null;
	if (lineBefore.slice(marker + 2).includes(')')) return null;
	return replaceInserted(insertPos, inserted, ')');
}

function convertColon(doc: string, insertPos: number, inserted: string, settings: AliasSettings): TextReplacement | null {
	if (settings.features.emoji) return replaceInserted(insertPos, inserted, ':');
	if (insertPos > 0 && doc[insertPos - 1] === '-') return replaceInserted(insertPos, inserted, ':');
	// 交互式表格编辑打开时，分隔行一旦含有全角冒号，整张表就解析失败。
	// 这个开关开或关，分隔行上的冒号别名都要换成 :。tableEditing 只记录该设置。
	if (isTableDelimiterLine(doc, insertPos, settings.aliases[':'] ?? [])) {
		return replaceInserted(insertPos, inserted, ':');
	}
	const previous = insertPos > 0 ? doc[insertPos - 1] : '';
	const closeAliases = settings.aliases[']'] ?? [];
	if (previous === ']' || closeAliases.includes(previous)) return replaceInserted(insertPos, inserted, ':');
	if (settings.features.deflist && isDefinitionColonPrefix(linePrefix(doc, insertPos))) return replaceInserted(insertPos, inserted, ':');
	return null;
}

function isDefinitionColonPrefix(prefix: string): boolean {
	const body = prefix.slice(skipBlockQuotePrefix(prefix));
	return isMarkdownSpaceRun(body);
}

function isTableDelimiterLine(doc: string, pos: number, colonAliases: readonly string[]): boolean {
	const lineStart = doc.lastIndexOf('\n', pos - 1) + 1;
	let lineEnd = doc.indexOf('\n', pos);
	if (lineEnd < 0) lineEnd = doc.length;
	const raw = doc.slice(lineStart, lineEnd).replace(/\r/g, '');
	const line = raw.slice(skipBlockQuotePrefix(raw));
	if (!line.includes('|')) return false;
	let sawDash = false;
	for (const char of line) {
		if (char === '-') {
			sawDash = true;
			continue;
		}
		if (char === '|' || char === ' ' || char === '\t' || char === ':') continue;
		if (colonAliases.includes(char)) continue;
		return false;
	}
	return sawDash;
}

function convertAlignmentColon(doc: string, insertPos: number, inserted: string, settings: AliasSettings): TextReplacement | null {
	if (insertPos === 0) return null;
	const previous = doc[insertPos - 1];
	const colonAliases = settings.aliases[':'] ?? [];
	if (!colonAliases.includes(previous)) return null;
	return {
		from: insertPos - 1,
		to: insertPos + inserted.length,
		insert: ':-',
		original: doc.slice(insertPos - 1, insertPos + inserted.length),
	};
}

function convertBrace(
	doc: string,
	insertPos: number,
	inserted: string,
	symbol: '{' | '}',
	settings: AliasSettings,
): TextReplacement | null {
	if (settings.features.katex && isInsideMath(doc, insertPos)) return replaceInserted(insertPos, inserted, symbol);
	if (!settings.features.toc) return null;
	if (symbol === '{') return convertTocOpenBrace(doc, insertPos, inserted, settings);
	return convertTocCloseBrace(doc, insertPos, inserted);
}

function convertTocOpenBrace(doc: string, insertPos: number, inserted: string, settings: AliasSettings): TextReplacement | null {
	if (insertPos === 0) return null;
	const previous = doc[insertPos - 1];
	if (previous === '$') return replaceInserted(insertPos, inserted, '{');
	const dollarAliases = settings.aliases['$'] ?? [];
	if (!dollarAliases.includes(previous)) return null;
	return {
		from: insertPos - 1,
		to: insertPos + inserted.length,
		insert: '${',
		original: doc.slice(insertPos - 1, insertPos + inserted.length),
	};
}

function convertTocCloseBrace(doc: string, insertPos: number, inserted: string): TextReplacement | null {
	const marker = '${toc';
	if (insertPos < marker.length || doc.slice(insertPos - marker.length, insertPos) !== marker) return null;
	return replaceInserted(insertPos, inserted, '}');
}

function convertCaret(doc: string, insertPos: number, inserted: string, settings: AliasSettings): TextReplacement | null {
	const caretAliases = settings.aliases['^'] ?? [];
	if (settings.features.footnote) {
		const reference = convertFootnoteCaret(doc, insertPos, inserted, settings.aliases['['] ?? []);
		if (reference) return reference;
	}
	if (settings.features.multitable) {
		const span = convertRowspan(doc, insertPos, inserted, caretAliases);
		if (span) return span;
	}
	if (!settings.features.sup) return null;
	return convertSuperscriptAlias(doc, insertPos, inserted, caretAliases);
}

function convertFootnoteCaret(
	doc: string,
	insertPos: number,
	inserted: string,
	openAliases: readonly string[],
): TextReplacement | null {
	if (insertPos === 0) return null;
	const previous = doc[insertPos - 1];
	if (previous === '[') return replaceInserted(insertPos, inserted, '^');
	if (!openAliases.includes(previous)) return null;
	return {
		from: insertPos - 1,
		to: insertPos + inserted.length,
		insert: '[^',
		original: doc.slice(insertPos - 1, insertPos + inserted.length),
	};
}

function convertInlineFootnote(
	doc: string,
	insertPos: number,
	inserted: string,
	caretAliases: readonly string[],
): TextReplacement | null {
	if (insertPos === 0) return null;
	const previous = doc[insertPos - 1];
	if (previous === '^') return replaceInserted(insertPos, inserted, '[');
	if (caretAliases.includes(previous)) {
		return {
			from: insertPos - 1,
			to: insertPos + inserted.length,
			insert: '^[',
			original: doc.slice(insertPos - 1, insertPos + inserted.length),
		};
	}
	if (insertPos >= ELLIPSIS.length && doc.slice(insertPos - ELLIPSIS.length, insertPos) === ELLIPSIS && caretAliases.includes(ELLIPSIS)) {
		return {
			from: insertPos - ELLIPSIS.length,
			to: insertPos + inserted.length,
			insert: '^[',
			original: doc.slice(insertPos - ELLIPSIS.length, insertPos + inserted.length),
		};
	}
	return null;
}

function convertEllipsisFootnote(
	doc: string,
	insertPos: number,
	inserted: string,
	openAliases: readonly string[],
): TextReplacement | null {
	const closer = superscriptDelimiter(doc, insertPos, inserted);
	if (!closer || closer.from === 0) return null;
	const previous = doc[closer.from - 1];
	if (previous !== '[' && !openAliases.includes(previous)) return null;
	const openLength = previous.length;
	return {
		from: closer.from - openLength,
		to: closer.to,
		insert: '[^',
		original: doc.slice(closer.from - openLength, closer.to),
	};
}

function closesFootnote(doc: string, pos: number): boolean {
	const lineStart = doc.lastIndexOf('\n', pos - 1) + 1;
	const before = doc.slice(lineStart, pos);
	const open = Math.max(before.lastIndexOf('^['), before.lastIndexOf('[^'));
	if (open < 0) return false;
	const label = before.slice(open + 2);
	return label.length > 0 && label.length <= LABEL_LIMIT && !label.includes(']') && !label.includes('[');
}

function convertRowspan(
	doc: string,
	insertPos: number,
	inserted: string,
	caretAliases: readonly string[],
): TextReplacement | null {
	if (insertPos === 0) return null;
	const previous = doc[insertPos - 1];
	if (previous !== '^' && !caretAliases.includes(previous)) return null;
	return {
		from: insertPos - 1,
		to: insertPos + inserted.length,
		insert: '^^',
		original: doc.slice(insertPos - 1, insertPos + inserted.length),
	};
}

function convertSuperscriptAlias(
	doc: string,
	insertPos: number,
	inserted: string,
	caretAliases: readonly string[],
): TextReplacement | null {
	const lineStart = doc.lastIndexOf('\n', insertPos - 1) + 1;
	const lineBefore = doc.slice(lineStart, insertPos);
	const openRel = findSingleCaret(lineBefore, caretAliases);
	if (openRel < 0) return null;
	const label = lineBefore.slice(openRel + 1);
	if (!isScriptLabel(label)) return null;
	const from = lineStart + openRel;
	const to = insertPos + inserted.length;
	return {
		from,
		to,
		insert: `^${label}^`,
		original: doc.slice(from, to),
	};
}

function findSingleCaret(lineBefore: string, caretAliases: readonly string[]): number {
	for (let index = lineBefore.length - 1; index >= 0; index -= 1) {
		const char = lineBefore[index];
		if (!isCaretChar(char, caretAliases)) continue;
		const previous = index > 0 ? lineBefore[index - 1] : '';
		const next = lineBefore[index + 1] || '';
		if (isCaretChar(previous, caretAliases) || isCaretChar(next, caretAliases)) continue;
		if (previous === '[') continue;
		return index;
	}
	return -1;
}

function isCaretChar(char: string, caretAliases: readonly string[]): boolean {
	return char === '^' || caretAliases.includes(char);
}

function isInsideMath(doc: string, pos: number): boolean {
	const source = doc.slice(0, pos);
	const lines = source.split('\n');
	let block = false;
	for (let index = 0; index < lines.length - 1; index += 1) {
		if (/^[ \t\u3000]*\$\$[ \t\u3000]*$/.test(lines[index].replace(/\r$/, ''))) block = !block;
	}
	if (block) return true;
	const line = lines[lines.length - 1].replace(/\r/g, '');
	return unescapedCharCount(line, '$') % 2 === 1;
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
