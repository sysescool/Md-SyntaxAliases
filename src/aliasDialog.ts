import { t } from './i18n';
import { symbolDescription, symbolTitle, syntaxSymbols, SyntaxSymbol } from './symbols';

export interface AliasDialogValues {
	profileId: string;
	profiles: { id: string; name: string }[];
	aliases: Record<string, string>;
	disabledHints?: Record<string, string>;
}

export function renderAliasDialog(values: AliasDialogValues): string {
	const options = values.profiles.map(profile => {
		const selected = profile.id === values.profileId ? ' selected' : '';
		return `<option value="${escapeHtml(profile.id)}"${selected}>${escapeHtml(profile.name)}</option>`;
	}).join('');
	const rows = syntaxSymbols.map(spec => renderRow(spec, values.aliases[spec.id] ?? '', values.disabledHints?.[spec.id] ?? '')).join('');
	return `<form name="aliases">
<style>
	/* Joplin 对话框网页本身是 overflow:hidden，窗口变矮时内容会被裁掉。
	   把表单铺满网页，由它自己出右侧滚动条。 */
	html, body, #joplin-plugin-content-root, #joplin-plugin-content {
		height: 100%;
		min-height: 0;
	}
	body { margin: 0; overflow: hidden; font-family: sans-serif; }
	#joplin-plugin-content { position: relative; }
	form {
		position: absolute;
		inset: 0;
		margin: 0;
		overflow-y: auto;
		box-sizing: border-box;
		scrollbar-gutter: stable;
		scrollbar-color: rgba(120, 120, 120, 0.85) transparent;
	}
	form::-webkit-scrollbar { width: 12px; }
	form::-webkit-scrollbar-thumb { background: rgba(120, 120, 120, 0.8); border-radius: 6px; }
	.bar { margin: 0 0 12px; }
	select { font-size: 14px; }
	table { width: 100%; border-collapse: collapse; }
	th, td { padding: 6px 8px; text-align: left; vertical-align: middle; border-bottom: 1px solid rgba(128, 128, 128, 0.35); }
	th.sym { width: 4.5em; font-family: ui-monospace, monospace; font-size: 20px; font-weight: 600; }
	td.name { width: 6em; white-space: nowrap; }
	input { width: 100%; box-sizing: border-box; font-size: 15px; padding: 6px 8px; }
	input:disabled { opacity: 0.55; }
	.hint { margin-top: 4px; font-size: 12px; line-height: 1.4; }
</style>
<p class="bar">
	<label>${escapeHtml(t('profile.label'))} <select name="profile">${options}</select></label>
</p>
<p>${escapeHtml(t('dialog.intro'))}</p>
<p>${escapeHtml(t('dialog.extensionHint'))}</p>
<table>
	<thead><tr><th class="sym">${escapeHtml(t('dialog.column.symbol'))}</th><th>${escapeHtml(t('dialog.column.name'))}</th><th>${escapeHtml(t('dialog.column.alias'))}</th></tr></thead>
	<tbody>${rows}</tbody>
</table>
</form>`;
}

function renderRow(spec: SyntaxSymbol, aliases: string, hint: string): string {
	const disabled = hint ? ' disabled' : '';
	const title = hint || symbolDescription(spec.id);
	const note = hint ? `<div class="hint">${escapeHtml(hint)}</div>` : '';
	return `<tr>
		<th class="sym" scope="row">${escapeHtml(spec.symbol)}</th>
		<td class="name">${escapeHtml(symbolTitle(spec.id))}</td>
		<td><input name="${escapeHtml(spec.id)}" value="${escapeHtml(aliases)}"${disabled} spellcheck="false" title="${escapeHtml(title)}">${note}</td>
	</tr>`;
}

function escapeHtml(text: string): string {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}
