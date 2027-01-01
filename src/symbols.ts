import { t } from './i18n';

export interface LanguageProfile {
	id: string;
	name: string;
	aliases: Record<string, string[]>;
}

export interface SyntaxSymbol {
	id: string;
	symbol: string;
}

// 数组顺序就是符号表从上到下的顺序。同一个别名出现在多行时，靠上的那一行生效。
export const syntaxSymbols: SyntaxSymbol[] = [
	{ id: 'hash', symbol: '#' },
	{ id: 'quote', symbol: '>' },
	{ id: 'dash', symbol: '-' },
	{ id: 'star', symbol: '*' },
	{ id: 'underscore', symbol: '_' },
	{ id: 'backtick', symbol: '`' },
	{ id: 'tilde', symbol: '~' },
	{ id: 'caret', symbol: '^' },
	{ id: 'equal', symbol: '=' },
	{ id: 'plus', symbol: '+' },
	{ id: 'backslash', symbol: '\\' },
	{ id: 'dollar', symbol: '$' },
	{ id: 'pipe', symbol: '|' },
	{ id: 'bang', symbol: '!' },
	{ id: 'bracketOpen', symbol: '[' },
	{ id: 'bracketClose', symbol: ']' },
	{ id: 'parenOpen', symbol: '(' },
	{ id: 'parenClose', symbol: ')' },
	{ id: 'digit0', symbol: '0' },
	{ id: 'digit1', symbol: '1' },
	{ id: 'digit2', symbol: '2' },
	{ id: 'digit3', symbol: '3' },
	{ id: 'digit4', symbol: '4' },
	{ id: 'digit5', symbol: '5' },
	{ id: 'digit6', symbol: '6' },
	{ id: 'digit7', symbol: '7' },
	{ id: 'digit8', symbol: '8' },
	{ id: 'digit9', symbol: '9' },
	{ id: 'dot', symbol: '.' },
	{ id: 'colon', symbol: ':' },
	{ id: 'braceOpen', symbol: '{' },
	{ id: 'braceClose', symbol: '}' },
	{ id: 'lessThan', symbol: '<' },
];

export function symbolTitle(id: string): string {
	return t(`symbol.${id}.title`);
}

export function symbolDescription(id: string): string {
	return t(`symbol.${id}.description`);
}

export const settingKeys = {
	profile: 'mdSyntaxAliases.profile',
	delay: 'mdSyntaxAliases.delay',
} as const;

export const defaultDelayMs = 100;

export function aliasSettingKey(id: string): string {
	return `mdSyntaxAliases.alias.${id}`;
}
