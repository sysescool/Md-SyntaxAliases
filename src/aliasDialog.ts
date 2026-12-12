import { syntaxSymbols, SyntaxSymbol } from './symbols';

export interface AliasDialogValues {
	profileId: string;
	profiles: { id: string; name: string }[];
	aliases: Record<string, string>;
}

export function renderAliasDialog(values: AliasDialogValues): string {
	const options = values.profiles.map(profile => {
		const selected = profile.id === values.profileId ? ' selected' : '';
		return `<option value="${escapeHtml(profile.id)}"${selected}>${escapeHtml(profile.name)}</option>`;
	}).join('');
	const rows = syntaxSymbols.map(spec => renderRow(spec, values.aliases[spec.id] ?? '')).join('');
	return `<form name="aliases">
<style>
	body { margin: 0; font-family: sans-serif; }
	.bar { margin: 0 0 12px; }
	select { font-size: 14px; }
	table { width: 100%; border-collapse: collapse; }
	th, td { padding: 6px 8px; text-align: left; vertical-align: middle; border-bottom: 1px solid rgba(128, 128, 128, 0.35); }
	th.sym { width: 4.5em; font-family: ui-monospace, monospace; font-size: 20px; font-weight: 600; }
	td.name { width: 6em; white-space: nowrap; }
	input { width: 100%; box-sizing: border-box; font-size: 15px; padding: 6px 8px; }
</style>
<p class="bar">
	<label>默认档语言 <select name="profile">${options}</select></label>
</p>
<p>每一行左边是语法符号，右边用逗号填写你要替换成它的字符。例如公式可以写成 ¥, ￥, €, £。</p>
<table>
	<thead><tr><th class="sym">符号</th><th>名称</th><th>别名</th></tr></thead>
	<tbody>${rows}</tbody>
</table>
</form>`;
}

function renderRow(spec: SyntaxSymbol, aliases: string): string {
	return `<tr>
		<th class="sym" scope="row">${escapeHtml(spec.symbol)}</th>
		<td class="name">${escapeHtml(spec.title)}</td>
		<td><input name="${escapeHtml(spec.id)}" value="${escapeHtml(aliases)}" spellcheck="false" title="${escapeHtml(spec.description)}"></td>
	</tr>`;
}

function escapeHtml(text: string): string {
	return text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');
}
