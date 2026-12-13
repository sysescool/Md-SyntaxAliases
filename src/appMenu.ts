import { MenuItem } from 'api/types';
import { t } from './i18n';

export const commands = {
	openEditor: 'mdSyntaxAliases.openEditor',
	revert: 'mdSyntaxAliases.revert',
} as const;

// Joplin 把这条登记进「工具 → 选项 → 键盘快捷键」。
// 用户改过之后，插件不会在下次启动时把它盖回去。
// CmdOrCtrl 在 Windows 和 Linux 上是 Ctrl，在 macOS 上是 Cmd；Alt 在 macOS 上显示为 Option。
export const revertAccelerator = 'CmdOrCtrl+Alt+Z';

export function toolsMenuItems(): MenuItem[] {
	return [
		{
			commandName: commands.openEditor,
			label: t('command.editAliases'),
		},
		{
			commandName: commands.revert,
			label: t('command.revert'),
			accelerator: revertAccelerator,
		},
	];
}

export function platformAccelerator(accelerator: string, platform: 'darwin' | 'linux' | 'win32'): string {
	return accelerator
		.replace(/CmdOrCtrl/g, platform === 'darwin' ? 'Cmd' : 'Ctrl')
		.replace(/Option/g, platform === 'darwin' ? 'Option' : 'Alt')
		.replace(/Alt/g, platform === 'darwin' ? 'Option' : 'Alt');
}
