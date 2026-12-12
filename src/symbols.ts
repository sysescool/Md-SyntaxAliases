export interface LanguageProfile {
	id: string;
	name: string;
	aliases: Record<string, string[]>;
}

export interface SyntaxSymbol {
	id: string;
	symbol: string;
	title: string;
	description: string;
}

// 数组顺序就是设置页从上到下的顺序。同一个别名出现在多行时，靠上的那一行生效。
export const syntaxSymbols: SyntaxSymbol[] = [
	{ id: 'hash', symbol: '#', title: '标题', description: '只在行首换成 #，前面可以是空格、Tab 或已经换成的 #。' },
	{ id: 'quote', symbol: '>', title: '引用', description: '只在行首换成 >。句中的书名号保持原样。' },
	{ id: 'dash', symbol: '-', title: '列表', description: '只在行首换成 -。句中的连字符保持原样。' },
	{ id: 'star', symbol: '*', title: '星号', description: '在代码以外的任意位置换成 *。' },
	{ id: 'underscore', symbol: '_', title: '下划线', description: '在代码以外的任意位置换成 _。' },
	{ id: 'backtick', symbol: '`', title: '反引号', description: '全角｀随处换成反引号，包括代码里面。其他别名只在行首、空白后、紧挨反引号，或用来结束行内代码时替换。' },
	{ id: 'tilde', symbol: '~', title: '波浪号', description: '连续两个换成 ~~。包住短公式时换成下标。一行里已经有至少三个半角 ~ 的代码围栏不再替换。' },
	{ id: 'caret', symbol: '^', title: '上标', description: '单个字符的别名在代码外直接换成 ^。…… 只在成对、且中间是短公式时换成上标。' },
	{ id: 'equal', symbol: '=', title: '高亮', description: '在代码以外的任意位置换成 =。' },
	{ id: 'plus', symbol: '+', title: '加号', description: '在代码以外的任意位置换成 +。' },
	{ id: 'backslash', symbol: '\\', title: '转义', description: '在代码以外的任意位置换成 \\。' },
	{ id: 'dollar', symbol: '$', title: '公式', description: '在行首、空白后、紧挨 $，或已经写在公式里时换成 $。句中的金额保持原样。' },
	{ id: 'pipe', symbol: '|', title: '表格', description: '在代码以外的任意位置换成 |。' },
	{ id: 'bang', symbol: '!', title: '图片', description: '不单独替换。行首或空白后再打出左方括号的别名时，一起换成 ![。' },
	{ id: 'bracketOpen', symbol: '[', title: '左方括号', description: '不单独替换。用在图片开头，或与右方括号、左圆括号一起组成链接。' },
	{ id: 'bracketClose', symbol: ']', title: '右方括号', description: '不单独替换。作为链接文字的结尾，等左圆括号打出来时一起换成 ]。' },
	{ id: 'parenOpen', symbol: '(', title: '左圆括号', description: '同一行上，左方括号和右方括号包住文字之后，换成链接里的 (。' },
	{ id: 'parenClose', symbol: ')', title: '右圆括号', description: '已经写在 [文字]( 后面时换成 )。' },
	{ id: 'dot', symbol: '.', title: '有序列表', description: '只在行首数字后面换成 .，例如 1。 变成 1.。句尾的句号保持原样。' },
	{ id: 'colon', symbol: ':', title: '冒号', description: '在代码以外直接换成 :。默认留空。' },
	{ id: 'braceOpen', symbol: '{', title: '左花括号', description: '在代码以外直接换成 {。默认留空。' },
	{ id: 'braceClose', symbol: '}', title: '右花括号', description: '在代码以外直接换成 }。默认留空。' },
	{ id: 'lessThan', symbol: '<', title: '小于号', description: '在代码以外直接换成小于号。默认留空。' },
];

export const settingKeys = {
	profile: 'mdSyntaxAliases.profile',
	delay: 'mdSyntaxAliases.delay',
} as const;

export const defaultDelayMs = 100;

export function aliasSettingKey(id: string): string {
	return `mdSyntaxAliases.alias.${id}`;
}
