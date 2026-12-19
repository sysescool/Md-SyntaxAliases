// Joplin「工具 → 选项 → Markdown」里带开关、并且会用到本插件符号的扩展。
// 默认值与 Joplin 一致。软换行、Typographer、Linkify、Mermaid、ABC、Fountain
// 以及音视频播放器不新增这里的分隔符，所以不在这张表里。

export const markdownFeatureIds = [
	'katex',
	'mark',
	'footnote',
	'toc',
	'sub',
	'sup',
	'deflist',
	'emoji',
	'insert',
	'multitable',
] as const;

export type MarkdownFeatureId = typeof markdownFeatureIds[number];

export type MarkdownFeatures = Record<MarkdownFeatureId, boolean>;

// 「工具 → 选项 → Markdown 编辑器 → 交互式表格编辑」。打开时表格画成可点的格子，
// 分隔行里的对齐冒号仍必须是半角 :，否则整张表解析失败，格子也不会出现。
export const tableEditingSettingKey = 'editor.tableEditing';
export const defaultTableEditing = true;

export const markdownFeatureSettingKeys: Record<MarkdownFeatureId, string> = {
	katex: 'markdown.plugin.katex',
	mark: 'markdown.plugin.mark',
	footnote: 'markdown.plugin.footnote',
	toc: 'markdown.plugin.toc',
	sub: 'markdown.plugin.sub',
	sup: 'markdown.plugin.sup',
	deflist: 'markdown.plugin.deflist',
	emoji: 'markdown.plugin.emoji',
	insert: 'markdown.plugin.insert',
	multitable: 'markdown.plugin.multitable',
};

export const defaultMarkdownFeatures: MarkdownFeatures = {
	katex: true,
	mark: true,
	footnote: true,
	toc: true,
	sub: false,
	sup: false,
	deflist: false,
	emoji: false,
	insert: false,
	multitable: false,
};

// 只在扩展语法里出现的符号。数组里任何一个开关打开，符号表里这一行就可以编辑。
// 没列在这里的符号基础语法也用，输入框始终可编辑。
const extendedOnlySymbols: Record<string, readonly MarkdownFeatureId[]> = {
	'^': ['footnote', 'sup', 'multitable'],
	'$': ['katex', 'toc'],
	'{': ['katex', 'toc'],
	'}': ['katex', 'toc'],
};

export function enablingFeatures(symbol: string): readonly MarkdownFeatureId[] | null {
	return extendedOnlySymbols[symbol] ?? null;
}

export function symbolInputsEnabled(symbol: string, features: MarkdownFeatures): boolean {
	const keys = enablingFeatures(symbol);
	if (!keys) return true;
	return keys.some(key => features[key]);
}

export function normalizeFeatures(value: unknown): MarkdownFeatures {
	const features: MarkdownFeatures = { ...defaultMarkdownFeatures };
	if (!value || typeof value !== 'object') return features;
	const record = value as Record<string, unknown>;
	for (const id of markdownFeatureIds) {
		const flag = record[id];
		if (typeof flag === 'boolean') features[id] = flag;
	}
	return features;
}

export function featuresFromGlobalValues(values: readonly unknown[]): MarkdownFeatures {
	const features: MarkdownFeatures = { ...defaultMarkdownFeatures };
	markdownFeatureIds.forEach((id, index) => {
		const flag = values[index];
		if (typeof flag === 'boolean') features[id] = flag;
	});
	return features;
}

export function normalizeTableEditing(value: unknown): boolean {
	return typeof value === 'boolean' ? value : defaultTableEditing;
}
