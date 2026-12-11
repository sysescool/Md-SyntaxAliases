import { isolateHistory } from '@codemirror/commands';
import { EditorSelection, Prec, Transaction } from '@codemirror/state';
import { EditorView, keymap, ViewPlugin, ViewUpdate } from '@codemirror/view';
import { canEvaluateInsertion, editorCommands, evaluate, normalizeSettings, TextReplacement } from './rules';

interface CodeMirrorWrapper {
	cm6?: unknown;
	editor: EditorView;
	addExtension: (extension: unknown) => void;
	registerCommand: (name: string, callback: (...args: unknown[]) => unknown) => void;
}

interface ContentScriptContext {
	postMessage: (message: unknown) => Promise<unknown>;
}

interface LastAlias {
	from: number;
	to: number;
	original: string;
	converted: string;
}

export default (context: ContentScriptContext) => {
	return {
		plugin: async (codeMirrorWrapper: CodeMirrorWrapper) => {
			if (!codeMirrorWrapper.cm6) return;

			const settings = {
				current: normalizeSettings(await context.postMessage('getSettings')),
			};

			const aliasPlugin = ViewPlugin.fromClass(class {
				last: LastAlias | null = null;
				private applying = false;

				update(update: ViewUpdate) {
					if (this.applying) return;
					if (this.last && update.docChanged) this.track(update);
					this.consider(update);
				}

				revert(view: EditorView = codeMirrorWrapper.editor): boolean {
					if (!this.last) return false;
					const { from, to, original, converted } = this.last;
					try {
						if (view.state.doc.sliceString(from, to) !== converted) {
							this.last = null;
							return false;
						}
					} catch (error) {
						this.last = null;
						console.warn('Md Syntax Aliases: could not read the editor', error);
						return false;
					}

					this.applying = true;
					this.last = null;
					try {
						view.dispatch({
							changes: { from, to, insert: original },
							selection: EditorSelection.cursor(from + original.length),
							annotations: aliasAnnotations(),
						});
						return true;
					} catch (error) {
						console.warn('Md Syntax Aliases: revert failed', error);
						return false;
					} finally {
						this.applying = false;
					}
				}

				private track(update: ViewUpdate) {
					if (!this.last) return;
					try {
						const from = update.changes.mapPos(this.last.from, 1);
						const to = update.changes.mapPos(this.last.to, -1);
						if (to <= from || update.state.doc.sliceString(from, to) !== this.last.converted) {
							this.last = null;
							return;
						}
						this.last = { ...this.last, from, to };
					} catch {
						this.last = null;
					}
				}

				private consider(update: ViewUpdate) {
					if (!update.docChanged) return;
					const changing = update.transactions.filter(tr => tr.docChanged);
					if (changing.length !== 1) return;
					const insertion = singleTypedCharacter(changing[0]);
					if (!insertion) return;

					const spec = evaluate(update.state.doc.toString(), insertion.from, insertion.text, settings.current);
					if (!spec) return;

					const view = update.view;
					setTimeout(() => this.apply(view, spec), 0);
				}

				private apply(view: EditorView, spec: TextReplacement) {
					try {
						if (view.state.doc.sliceString(spec.from, spec.to) !== spec.original) return;
						this.applying = true;
						this.last = {
							from: spec.from,
							to: spec.from + spec.insert.length,
							original: spec.original,
							converted: spec.insert,
						};
						view.dispatch({
							changes: { from: spec.from, to: spec.to, insert: spec.insert },
							selection: EditorSelection.cursor(spec.from + spec.insert.length),
							annotations: aliasAnnotations(),
						});
					} catch (error) {
						this.last = null;
						console.warn('Md Syntax Aliases: replacement failed', error);
					} finally {
						this.applying = false;
					}
				}
			});

			codeMirrorWrapper.addExtension([
				aliasPlugin,
				Prec.high(keymap.of([{
					key: 'Mod-Alt-z',
					run(view) {
						return view.plugin(aliasPlugin)?.revert(view) ?? false;
					},
				}])),
			]);

			codeMirrorWrapper.registerCommand(editorCommands.setSettings, (value: unknown) => {
				settings.current = normalizeSettings(value);
			});
			codeMirrorWrapper.registerCommand(editorCommands.revert, () => {
				return codeMirrorWrapper.editor.plugin(aliasPlugin)?.revert() ?? false;
			});
		},
	};
};

function singleTypedCharacter(tr: Transaction): { from: number; text: string } | null {
	if (!tr.isUserEvent('input.type')) return null;
	let count = 0;
	let from = 0;
	let text = '';
	tr.changes.iterChanges((_fromA, _toA, fromB, _toB, inserted) => {
		count += 1;
		from = fromB;
		text = inserted.toString();
	});
	if (count !== 1 || !canEvaluateInsertion(text)) return null;
	return { from, text };
}

function aliasAnnotations() {
	return [
		Transaction.userEvent.of('input.alias'),
		isolateHistory.of('full'),
	];
}
