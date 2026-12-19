import joplin from 'api';
import { ContentScriptType, MenuItemLocation, SettingItem, SettingItemType, ToolbarButtonLocation } from 'api/types';
import { renderAliasDialog } from './aliasDialog';
import { activateLocale, loadBundledCatalogs, t } from './i18n';
import {
	enablingFeatures,
	featuresFromGlobalValues,
	symbolInputsEnabled,
	MarkdownFeatureId,
	markdownFeatureIds,
	markdownFeatureSettingKeys,
	normalizeTableEditing,
	tableEditingSettingKey,
} from './markdownFeatures';
import { languageProfile, languageProfiles } from './profileRegistry';
import { AliasSettings, aliasesFromProfile, defaultSettings, editorCommands, formatAliasList, settingsFromStored } from './rules';
import { commands, toolsMenuItems } from './appMenu';
import { aliasSettingKey, settingKeys, symbolDescription, symbolTitle, syntaxSymbols } from './symbols';

const sectionName = 'mdSyntaxAliases';
const contentScriptId = 'mdSyntaxAliases.cm6';

joplin.plugins.register({
	onStart: async function() {
		try {
			loadBundledCatalogs();
		} catch (error) {
			console.warn('Md Syntax Aliases: could not load translations', error);
		}
		await applyInterfaceLanguage();
		await registerSettings();
		await migrateEmptyColonAliases();
		await joplin.contentScripts.onMessage(contentScriptId, async (message: unknown) => {
			if (message === 'getSettings') return readSettings();
			return null;
		});
		await joplin.contentScripts.register(
			ContentScriptType.CodeMirrorPlugin,
			contentScriptId,
			'./contentScript.js',
		);
		await joplin.settings.onChange(() => {
			void pushSettings();
		});
		try {
			const dialog = await joplin.views.dialogs.create('mdSyntaxAliases.aliasDialog');
			try {
				await joplin.views.dialogs.setFitToContent(dialog, false);
			} catch (error) {
				console.warn('Md Syntax Aliases: could not size the symbol table', error);
			}
			await joplin.views.dialogs.setButtons(dialog, dialogButtons());
			await joplin.commands.register({
				name: commands.openEditor,
				label: t('command.editAliases'),
				iconName: 'fas fa-keyboard',
				execute: async () => {
					await openAliasDialog(dialog);
				},
			});
			await joplin.commands.register({
				name: commands.revert,
				label: t('command.revert'),
				execute: async () => {
					try {
						await joplin.commands.execute('editor.execCommand', {
							name: editorCommands.revert,
							args: [],
						});
					} catch (error) {
						console.warn('Md Syntax Aliases: revert command failed', error);
					}
				},
			});
			// Android 没有「工具」菜单。编辑器工具栏上的按钮用来打开符号表。
			if (await runningOnMobile()) {
				await joplin.views.toolbarButtons.create(
					'mdSyntaxAliases.editAliasesButton',
					commands.openEditor,
					ToolbarButtonLocation.EditorToolbar,
				);
			} else {
				await joplin.views.menus.create(
					'mdSyntaxAliases.menu',
					t('menu.title'),
					toolsMenuItems(),
					MenuItemLocation.Tools,
				);
			}
		} catch (error) {
			console.warn('Md Syntax Aliases: could not add the symbol table', error);
		}
	},
});

async function registerSettings(): Promise<void> {
	await joplin.settings.registerSection(sectionName, {
		label: t('settings.section.label'),
		iconName: 'fas fa-keyboard',
		description: t('settings.section.description'),
	});

	const profileOptions: Record<string, string> = {};
	for (const profile of languageProfiles) profileOptions[profile.id] = profile.name;

	const settings: Record<string, SettingItem> = {
		[settingKeys.delay]: {
			section: sectionName,
			public: true,
			type: SettingItemType.Int,
			value: defaultSettings.delayMs,
			minimum: 0,
			step: 10,
			label: t('settings.delay.label'),
			description: t('settings.delay.description'),
		},
		'mdSyntaxAliases.colonAliasDefaulted': {
			section: sectionName,
			public: false,
			type: SettingItemType.Bool,
			value: false,
			label: 'colonAliasDefaulted',
		},
		[settingKeys.profile]: {
			section: sectionName,
			public: false,
			type: SettingItemType.String,
			isEnum: true,
			value: 'zh-CN',
			options: profileOptions,
			label: t('profile.label'),
			description: t('profile.description'),
		},
	};

	for (const spec of syntaxSymbols) {
		settings[aliasSettingKey(spec.id)] = {
			section: sectionName,
			public: false,
			type: SettingItemType.String,
			value: formatAliasList(defaultSettings.aliases[spec.symbol] ?? []),
			label: `${spec.symbol}  ${symbolTitle(spec.id)}`,
			description: symbolDescription(spec.id),
		};
	}

	await joplin.settings.registerSettings(settings);
}

let editorOpen = false;

function dialogButtons(): { id: string; title: string }[] {
	return [
		{ id: 'applyProfile', title: t('dialog.applyProfile') },
		{ id: 'ok', title: t('dialog.save') },
		{ id: 'cancel', title: t('dialog.cancel') },
	];
}

async function runningOnMobile(): Promise<boolean> {
	try {
		const info = await joplin.versionInfo();
		return info.platform === 'mobile';
	} catch (error) {
		console.warn('Md Syntax Aliases: could not read the platform', error);
		return false;
	}
}

let warnedAboutLocale = false;

async function applyInterfaceLanguage(): Promise<void> {
	try {
		const values = await joplin.settings.globalValues(['locale']);
		const locale = values[0];
		if (typeof locale === 'string') activateLocale(locale);
	} catch (error) {
		if (warnedAboutLocale) return;
		warnedAboutLocale = true;
		console.warn('Md Syntax Aliases: could not read the language from Joplin settings', error);
	}
}

async function openAliasDialog(dialog: string): Promise<void> {
	if (editorOpen) return;
	editorOpen = true;
	try {
		await applyInterfaceLanguage();
		await joplin.views.dialogs.setButtons(dialog, dialogButtons());
		while (true) {
			const stored = await joplin.settings.values([
				settingKeys.profile,
				...syntaxSymbols.map(spec => aliasSettingKey(spec.id)),
			]);
			const features = await readMarkdownFeatures();
			const profileId = typeof stored[settingKeys.profile] === 'string' ? stored[settingKeys.profile] : 'zh-CN';
			const aliases: Record<string, string> = {};
			const disabledHints: Record<string, string> = {};
			for (const spec of syntaxSymbols) {
				const raw = stored[aliasSettingKey(spec.id)];
				aliases[spec.id] = typeof raw === 'string' ? raw : '';
				const keys = enablingFeatures(spec.symbol);
				if (keys && !keys.some(key => features[key])) disabledHints[spec.id] = extensionDisabledMessage(keys);
			}
			await joplin.views.dialogs.setHtml(dialog, renderAliasDialog({
				profileId,
				profiles: languageProfiles.map(profile => ({ id: profile.id, name: profile.name })),
				aliases,
				disabledHints,
			}));
			const result = await joplin.views.dialogs.open(dialog);
			const form = result.formData && result.formData.aliases ? result.formData.aliases as Record<string, unknown> : {};
			if (result.id === 'applyProfile') {
				const selected = typeof form.profile === 'string' ? form.profile : profileId;
				await joplin.settings.setValue(settingKeys.profile, selected);
				await applySelectedProfile();
				continue;
			}
			if (result.id !== 'ok') return;
			if (typeof form.profile === 'string') await joplin.settings.setValue(settingKeys.profile, form.profile);
			const enabledNow = await readMarkdownFeatures();
			for (const spec of syntaxSymbols) {
				if (!symbolInputsEnabled(spec.symbol, enabledNow)) continue;
				if (!Object.prototype.hasOwnProperty.call(form, spec.id)) continue;
				const raw = form[spec.id];
				if (typeof raw !== 'string') continue;
				await joplin.settings.setValue(aliasSettingKey(spec.id), raw);
			}
			await pushSettings();
			return;
		}
	} finally {
		editorOpen = false;
	}
}

async function applySelectedProfile(): Promise<void> {
	const selected = await joplin.settings.value(settingKeys.profile);
	const profile = languageProfile(typeof selected === 'string' ? selected : '') ?? languageProfile('zh-CN');
	if (!profile) return;
	const aliases = aliasesFromProfile(profile);
	for (const spec of syntaxSymbols) {
		await joplin.settings.setValue(aliasSettingKey(spec.id), formatAliasList(aliases[spec.symbol] ?? []));
	}
}

async function readSettings(): Promise<AliasSettings> {
	const [values, features, tableEditing] = await Promise.all([
		joplin.settings.values([
			settingKeys.delay,
			...syntaxSymbols.map(spec => aliasSettingKey(spec.id)),
		]),
		readMarkdownFeatures(),
		readTableEditing(),
	]);
	return settingsFromStored(values, features, tableEditing);
}

async function readTableEditing(): Promise<boolean> {
	try {
		const values = await joplin.settings.globalValues([tableEditingSettingKey]);
		return normalizeTableEditing(values[0]);
	} catch (error) {
		console.warn('Md Syntax Aliases: could not read the interactive table editing setting', error);
		return normalizeTableEditing(undefined);
	}
}

// 旧版默认把 : 留空。已经装过插件的笔记库里，这一项仍是空字符串。
// 只在升级后补一次默认的 ：。用户之后再清空，就保持清空。
async function migrateEmptyColonAliases(): Promise<void> {
	const flag = 'mdSyntaxAliases.colonAliasDefaulted';
	try {
		if (await joplin.settings.value(flag) === true) return;
		const key = aliasSettingKey('colon');
		const raw = await joplin.settings.value(key);
		if (typeof raw === 'string' && raw.trim() === '') {
			await joplin.settings.setValue(key, formatAliasList(defaultSettings.aliases[':'] ?? []));
		}
		await joplin.settings.setValue(flag, true);
	} catch (error) {
		console.warn('Md Syntax Aliases: could not fill the default colon alias', error);
	}
}

async function readMarkdownFeatures() {
	try {
		const values = await joplin.settings.globalValues(markdownFeatureIds.map(id => markdownFeatureSettingKeys[id]));
		return featuresFromGlobalValues(values);
	} catch (error) {
		console.warn('Md Syntax Aliases: could not read Markdown extension settings', error);
		return featuresFromGlobalValues([]);
	}
}

function extensionDisabledMessage(keys: readonly MarkdownFeatureId[]): string {
	const names = keys.map(extensionName).join(', ');
	return t('dialog.extensionDisabled').replace('{names}', names);
}

function extensionName(id: MarkdownFeatureId): string {
	switch (id) {
		case 'katex': return t('extension.katex');
		case 'mark': return t('extension.mark');
		case 'footnote': return t('extension.footnote');
		case 'toc': return t('extension.toc');
		case 'sub': return t('extension.sub');
		case 'sup': return t('extension.sup');
		case 'deflist': return t('extension.deflist');
		case 'emoji': return t('extension.emoji');
		case 'insert': return t('extension.insert');
		case 'multitable': return t('extension.multitable');
		default: return id;
	}
}

async function pushSettings(): Promise<void> {
	try {
		const settings = await readSettings();
		await joplin.commands.execute('editor.execCommand', {
			name: editorCommands.setSettings,
			args: [settings],
		});
	} catch (error) {
		console.warn('Md Syntax Aliases: could not push settings', error);
	}
}
