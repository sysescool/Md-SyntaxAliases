import * as assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { describe, it } from 'node:test';
import { commands, platformAccelerator, revertAccelerator, toolsMenuItems } from '../src/appMenu';
import { activateLocale, catalogFromJson, installCatalogs, localeIdFromFilename } from '../src/i18n';

function readLocaleDir(dir: string): Record<string, Record<string, string>> {
	const catalogs: Record<string, Record<string, string>> = {};
	for (const name of fs.readdirSync(dir)) {
		const id = localeIdFromFilename(name);
		if (!id) continue;
		catalogs[id] = catalogFromJson(JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')));
	}
	return catalogs;
}

const srcDir = path.join(__dirname, '../src');
const shipped = readLocaleDir(path.join(srcDir, 'locales'));

describe('undo last replacement command', () => {
	it('puts the command in the Tools menu with a shortcut users can change', () => {
		installCatalogs(shipped);
		activateLocale('zh_CN');
		const zh = toolsMenuItems();
		assert.deepEqual(zh.map(item => item.commandName), [commands.openEditor, commands.revert]);
		assert.equal(zh[0].label, '编辑符号别名');
		assert.equal(zh[1].label, '撤销上次替换');
		assert.equal(zh[1].accelerator, revertAccelerator);
		assert.equal(zh[0].accelerator, undefined);

		activateLocale('en_GB');
		const en = toolsMenuItems();
		assert.equal(en[0].label, 'Edit symbol aliases');
		assert.equal(en[1].label, 'Undo last replacement');
		assert.equal(en[1].accelerator, 'CmdOrCtrl+Alt+Z');
	});

	it('uses Ctrl+Alt+Z on Windows and Linux, and Cmd+Option+Z on macOS', () => {
		assert.equal(platformAccelerator(revertAccelerator, 'linux'), 'Ctrl+Alt+Z');
		assert.equal(platformAccelerator(revertAccelerator, 'win32'), 'Ctrl+Alt+Z');
		assert.equal(platformAccelerator(revertAccelerator, 'darwin'), 'Cmd+Option+Z');
	});

	it('registers that menu, and does not keep a second shortcut inside the editor', () => {
		const index = fs.readFileSync(path.join(srcDir, 'index.ts'), 'utf8');
		assert.match(index, /name: commands\.revert/);
		assert.match(index, /label: t\('command\.revert'\)/);
		assert.match(index, /toolsMenuItems\(\)/);
		assert.match(index, /MenuItemLocation\.Tools/);
		assert.match(index, /ToolbarButtonLocation\.EditorToolbar/);

		const editor = fs.readFileSync(path.join(srcDir, 'contentScript.ts'), 'utf8');
		assert.doesNotMatch(editor, /Mod-Alt-z/);
		assert.match(editor, /editorCommands\.revert/);
	});

	it('declares both desktop and mobile in the manifest', () => {
		const manifest = JSON.parse(fs.readFileSync(path.join(srcDir, 'manifest.json'), 'utf8'));
		assert.deepEqual(manifest.platforms, ['desktop', 'mobile']);
	});
});
