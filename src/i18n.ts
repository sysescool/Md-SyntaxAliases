declare global {
	namespace NodeJS {
		interface Require {
			context(directory: string, useSubdirectories: boolean, regExp: RegExp): {
				keys(): string[];
				(id: string): unknown;
			};
		}
	}
}

export interface Catalog {
	[key: string]: string;
}

// 译文在 ./locales，一种语言一个 JSON。构建时这些文件被打进插件。
// 新增或修改译文只动那个 JSON，不要在这里登记文件名。
// require.context 的目录必须写成字面量，构建工具才能把整个目录收进去。

let installed: Record<string, Catalog> = {};
let activeLocale = 'en_GB';

export function localeIdFromFilename(name: string): string | null {
	if (!name.endsWith('.json')) return null;
	const id = name.slice(0, -'.json'.length).replace(/-/g, '_');
	if (!/^[a-z]{2}(_[A-Za-z0-9]+)?$/.test(id)) return null;
	return id;
}

export function catalogFromJson(raw: unknown): Catalog {
	const catalog: Catalog = {};
	if (!raw || typeof raw !== 'object') return catalog;
	for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
		if (key.startsWith('_')) continue;
		if (typeof value !== 'string' || !value) continue;
		catalog[key] = value;
	}
	return catalog;
}

export function resolveLocale(locale: string, available: readonly string[]): string {
	const canonical = locale.trim().replace(/-/g, '_');
	if (canonical && available.includes(canonical)) return canonical;
	const language = canonical.split('_')[0].toLowerCase();
	if (language && available.includes(language)) return language;
	if (language) {
		const same = available.filter(id => id.split('_')[0].toLowerCase() === language);
		if (same.length === 1) return same[0];
	}
	if (available.includes('en_GB')) return 'en_GB';
	return [...available].sort()[0] ?? 'en_GB';
}

export function installCatalogs(catalogs: Record<string, Catalog>): void {
	installed = catalogs;
}

export function activateLocale(locale: string): string {
	activeLocale = resolveLocale(locale, Object.keys(installed));
	return activeLocale;
}

export function translate(locale: string, key: string, catalogs: Record<string, Catalog> = installed): string {
	const id = resolveLocale(locale, Object.keys(catalogs));
	const selected = catalogs[id]?.[key];
	if (selected) return selected;
	const english = catalogs.en_GB?.[key];
	if (english) return english;
	return key;
}

export function t(key: string): string {
	return translate(activeLocale, key);
}

export function loadBundledCatalogs(): void {
	const context = require.context('./locales', false, /\.json$/);
	const catalogs: Record<string, Catalog> = {};
	for (const key of context.keys()) {
		const id = localeIdFromFilename(key.replace(/^\.\//, ''));
		if (!id) continue;
		catalogs[id] = catalogFromJson(unwrapJson(context(key)));
	}
	installed = catalogs;
}

function unwrapJson(loaded: unknown): unknown {
	if (!loaded || typeof loaded !== 'object') return loaded;
	const value = loaded as Record<string, unknown>;
	if (typeof value['menu.title'] === 'string') return loaded;
	if (value.default && typeof value.default === 'object') return value.default;
	return loaded;
}
