import joplin from 'api';
import { ContentScriptType, MenuItemLocation, SettingItem, SettingItemType } from 'api/types';
import { renderAliasDialog } from './aliasDialog';
import { languageProfile, languageProfiles } from './profileRegistry';
import { AliasSettings, aliasesFromProfile, defaultSettings, editorCommands, formatAliasList, settingsFromStored } from './rules';
import { aliasSettingKey, settingKeys, syntaxSymbols } from './symbols';

const sectionName = 'mdSyntaxAliases';
const contentScriptId = 'mdSyntaxAliases.cm6';

joplin.plugins.register({
	onStart: async function() {
		await registerSettings();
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
			await joplin.views.dialogs.setFitToContent(dialog, false);
			await joplin.views.dialogs.setButtons(dialog, [
				{ id: 'applyProfile', title: '填入所选默认档' },
				{ id: 'ok', title: '保存' },
				{ id: 'cancel', title: '取消' },
			]);
			await joplin.commands.register({
				name: 'mdSyntaxAliases.openEditor',
				label: '编辑符号别名',
				execute: async () => {
					await openAliasDialog(dialog);
				},
			});
			await joplin.views.menus.create(
				'mdSyntaxAliases.menu',
				'Md 符号别名',
				[{
					commandName: 'mdSyntaxAliases.openEditor',
					label: '编辑符号别名',
				}],
				MenuItemLocation.Tools,
			);
			await joplin.commands.register({
				name: 'mdSyntaxAliases.revert',
				label: '撤销语法别名',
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
		} catch (error) {
			console.warn('Md Syntax Aliases: could not add the symbol table menu', error);
		}
	},
});

async function registerSettings(): Promise<void> {
	await joplin.settings.registerSection(sectionName, {
		label: 'Markdown 语法别名',
		iconName: 'fas fa-keyboard',
		description: '下面每一行左边是语法符号，右边用逗号填写别名，例如 ¥, ￥, €, £。菜单「工具 → Md 符号别名 → 编辑符号别名」会打开同一张表。',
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
			label: '替换延迟（毫秒）',
			description: '字符先出现在屏幕上，等这么久再替换。如果这段时间里又输入了下一个字符，立刻替换上一个。',
		},
		[settingKeys.profile]: {
			section: sectionName,
			public: true,
			type: SettingItemType.String,
			isEnum: true,
			value: 'zh-CN',
			options: profileOptions,
			label: '默认档语言',
			description: '这里只选择语言。要让它盖掉下面的别名，打开菜单「工具 → Md 符号别名 → 编辑符号别名」，再点「填入所选默认档」。',
		},
	};

	for (const spec of syntaxSymbols) {
		settings[aliasSettingKey(spec.id)] = {
			section: sectionName,
			public: true,
			type: SettingItemType.String,
			value: formatAliasList(defaultSettings.aliases[spec.symbol] ?? []),
			label: `${spec.symbol}  ${spec.title}`,
			description: spec.description,
		};
	}

	await joplin.settings.registerSettings(settings);
}

let editorOpen = false;

async function openAliasDialog(dialog: string): Promise<void> {
	if (editorOpen) return;
	editorOpen = true;
	try {
		while (true) {
			const stored = await joplin.settings.values([
				settingKeys.profile,
				...syntaxSymbols.map(spec => aliasSettingKey(spec.id)),
			]);
			const profileId = typeof stored[settingKeys.profile] === 'string' ? stored[settingKeys.profile] : 'zh-CN';
			const aliases: Record<string, string> = {};
			for (const spec of syntaxSymbols) {
				const raw = stored[aliasSettingKey(spec.id)];
				aliases[spec.id] = typeof raw === 'string' ? raw : '';
			}
			await joplin.views.dialogs.setHtml(dialog, renderAliasDialog({
				profileId,
				profiles: languageProfiles.map(profile => ({ id: profile.id, name: profile.name })),
				aliases,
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
			for (const spec of syntaxSymbols) {
				const raw = form[spec.id];
				await joplin.settings.setValue(aliasSettingKey(spec.id), typeof raw === 'string' ? raw : '');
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
	const values = await joplin.settings.values([
		settingKeys.delay,
		...syntaxSymbols.map(spec => aliasSettingKey(spec.id)),
	]);
	return settingsFromStored(values);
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
