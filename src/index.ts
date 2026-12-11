import joplin from 'api';
import { ContentScriptType, SettingItemType } from 'api/types';
import { AliasSettings, editorCommands, settingKeys, settingsFromStored } from './rules';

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
		await joplin.settings.onChange(() => {
			void pushSettings();
		});
	},
});

async function registerSettings(): Promise<void> {
	await joplin.settings.registerSection(sectionName, {
		label: 'Markdown 语法别名',
		iconName: 'fas fa-keyboard',
		description: '手打 Markdown 时，把中文全角符号换成语法符号。粘贴不会转换。Ctrl+Z 先撤销这一次替换，Ctrl+Alt+Z 只撤回上一次替换。',
	});

	await joplin.settings.registerSettings({
		[settingKeys.enabled]: {
			section: sectionName,
			public: true,
			type: SettingItemType.Bool,
			value: true,
			label: '启用自动替换',
			description: '关闭后，编辑器里不再替换符号。',
		},
		[settingKeys.lineStart]: {
			section: sectionName,
			public: true,
			type: SettingItemType.Bool,
			value: true,
			label: '行首标记',
			description: '行首的 》＃－ 换成 > # -。句中的书名号和连字符保持原样。',
		},
		[settingKeys.inline]: {
			section: sectionName,
			public: true,
			type: SettingItemType.Bool,
			value: true,
			label: '行内标记',
			description: '＊＿｀＼＝＋＾ 换成对应半角。· 换成 `（三个及以上是代码块）。￥ 在行首、空白后或公式里换成 $。连续 ～ 换成 ~~，～公式～ 换成 ~公式~。成对的 ……公式…… 换成 ^公式^。',
		},
		[settingKeys.table]: {
			section: sectionName,
			public: true,
			type: SettingItemType.Bool,
			value: true,
			label: '表格竖线',
			description: '｜ 换成 |。',
		},
		[settingKeys.link]: {
			section: sectionName,
			public: true,
			type: SettingItemType.Bool,
			value: true,
			label: '链接与图片',
			description: '写成链接或图片时，把 【】（） 和图片前的 ！ 换成 []() 与 !。单独的【注释】不会换。',
		},
		[settingKeys.extraMappings]: {
			section: sectionName,
			public: true,
			type: SettingItemType.String,
			value: '',
			label: '额外映射',
			description: '逗号分隔，每项为「原字符 空格 新字符」，例如：※ *。不能覆盖内置字符。',
		},
	});
}

async function readSettings(): Promise<AliasSettings> {
	const values = await joplin.settings.values(Object.values(settingKeys));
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
