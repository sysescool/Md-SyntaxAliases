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

interface Shield {
	from: number;
	to: number;
	text: string;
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
				top = false;
				shield: Shield | null = null;
				swallowHistory = false;
				swallowDelete = false;
				private applying = false;
				private pending: TextReplacement | null = null;
				private waitingCompose = false;
				private restoreJob: { at: number; text: string } | null = null;

				update(update: ViewUpdate) {
					if (this.applying) return;
					const held = this.swallowHistory ? this.shield : null;
					if (this.shield && update.docChanged) this.moveShield(update);
					if (held && !this.shield && update.docChanged && isHistoryUpdate(update)) {
						const at = Math.max(0, Math.min(update.changes.mapPos(held.from, 1), update.state.doc.length));
						this.restoreJob = { at, text: held.text };
					}
					if (this.last && update.docChanged) this.track(update);
					if (this.restoreJob) {
						const job = this.restoreJob;
						this.restoreJob = null;
						const view = update.view;
						setTimeout(() => this.insertOriginal(view, job.at, job.text), 0);
					}
					this.consider(update);
				}

				// Ctrl/Cmd+Z while the replacement is still the latest edit.
				// History often only has "insert .", so a normal undo leaves "1".
				// Swap the mark back to the typed character and ignore the extra undo
				// Joplin fires for the same key.
				undoAlias(view: EditorView): boolean {
					if (!this.top || !this.last) return false;
					const span = this.last;
					try {
						if (view.state.doc.sliceString(span.from, span.to) !== span.converted) return false;
					} catch {
						return false;
					}
					this.pending = null;
					this.swallowHistory = true;
					this.placeOriginal(view, span.from, span.to, span.original);
					setTimeout(() => {
						this.swallowHistory = false;
					}, 50);
					return true;
				}

				// Backspace and Delete must remove one character. A just-finished
				// input method otherwise deletes the whole 1. in one keypress.
				deleteAdjacent(view: EditorView, backward: boolean): boolean {
					if (this.swallowDelete) return true;
					if (!this.last) return false;
					const selection = view.state.selection.main;
					if (!selection.empty) return false;
					const { from, to, converted } = this.last;
					try {
						if (view.state.doc.sliceString(from, to) !== converted) return false;
					} catch {
						return false;
					}
					if (backward ? selection.head !== to : selection.head !== from) return false;

					this.swallowDelete = true;
					setTimeout(() => {
						this.swallowDelete = false;
					}, 0);
					this.applying = true;
					this.last = null;
					this.top = false;
					try {
						view.dispatch({
							changes: { from, to, insert: '' },
							selection: EditorSelection.cursor(from),
							userEvent: backward ? 'delete.backward' : 'delete.forward',
						});
						return true;
					} catch (error) {
						console.warn('Md Syntax Aliases: delete failed', error);
						return false;
					} finally {
						this.applying = false;
					}
				}

				revert(view: EditorView = codeMirrorWrapper.editor): boolean {
					if (!this.last) return false;
					const { from, to, original, converted } = this.last;
					try {
						if (view.state.doc.sliceString(from, to) !== converted) {
							this.last = null;
							this.top = false;
							return false;
						}
					} catch (error) {
						this.last = null;
						this.top = false;
						console.warn('Md Syntax Aliases: could not read the editor', error);
						return false;
					}

					this.applying = true;
					this.last = null;
					this.top = false;
					try {
						view.dispatch({
							changes: { from, to, insert: original },
							selection: EditorSelection.cursor(from + original.length),
							annotations: aliasAnnotations(),
						});
						this.shield = { from, to: from + original.length, text: original };
						return true;
					} catch (error) {
						console.warn('Md Syntax Aliases: revert failed', error);
						return false;
					} finally {
						this.applying = false;
					}
				}

				private moveShield(update: ViewUpdate) {
					if (!this.shield) return;
					const from = update.changes.mapPos(this.shield.from, 1);
					const to = update.changes.mapPos(this.shield.to, -1);
					if (to - from !== this.shield.text.length || update.state.doc.sliceString(from, to) !== this.shield.text) {
						this.shield = null;
						return;
					}
					this.shield = { ...this.shield, from, to };
				}

				private track(update: ViewUpdate) {
					if (!this.last) return;
					const span = this.last;
					let from = span.from;
					let to = span.to;
					try {
						from = update.changes.mapPos(span.from, 1);
						to = update.changes.mapPos(span.to, -1);
						if (to > from && update.state.doc.sliceString(from, to) === span.converted) {
							this.last = { ...span, from, to };
							if (update.transactions.some(tr => tr.isUserEvent('input.type') || tr.isUserEvent('delete') || tr.isUserEvent('input.paste'))) {
								this.top = false;
							}
							return;
						}
					} catch {
						this.last = null;
						this.top = false;
						return;
					}

					this.last = null;
					this.top = false;
					if (!isHistoryUpdate(update)) return;
					const at = Math.max(0, Math.min(from, update.state.doc.length));
					const end = Math.min(update.state.doc.length, at + span.original.length);
					if (end - at === span.original.length && update.state.doc.sliceString(at, end) === span.original) {
						this.shield = { from: at, to: end, text: span.original };
						return;
					}
					let removed = 0;
					let inserted = 0;
					update.changes.iterChanges((fromA, toA, _fromB, _toB, text) => {
						removed += toA - fromA;
						inserted += text.length;
					});
					if (removed - inserted > span.converted.length) return;
					this.restoreJob = { at, text: span.original };
				}

				private consider(update: ViewUpdate) {
					if (!update.docChanged) return;
					const changing = update.transactions.filter(tr => tr.docChanged);
					if (changing.length !== 1) return;
					const insertion = singleTypedCharacter(changing[0]);
					if (!insertion || this.shieldCovers(insertion)) return;

					const spec = evaluate(update.state.doc.toString(), insertion.from, insertion.text, settings.current);
					const view = update.view;
					// Input methods commit the final character after compositionend.
					// Replacing during the session lets that commit join the replacement,
					// so one undo skips the character the user actually typed.
					if (view.composing || view.compositionStarted) {
						this.pending = spec;
						this.armComposition(view);
						return;
					}
					if (!spec) return;
					this.pending = spec;
					this.scheduleFlush(view);
				}

				private armComposition(view: EditorView) {
					if (this.waitingCompose) return;
					this.waitingCompose = true;
					const finish = () => {
						if (!this.waitingCompose) return;
						if (view.composing || view.compositionStarted) return;
						this.waitingCompose = false;
						view.contentDOM.removeEventListener('compositionend', finish);
						this.scheduleFlush(view, 50);
					};
					view.contentDOM.addEventListener('compositionend', finish);
					setTimeout(finish, 0);
				}

				private scheduleFlush(view: EditorView, delay = 0) {
					setTimeout(() => this.flush(view), delay);
				}

				private flush(view: EditorView) {
					if (view.composing || view.compositionStarted) {
						this.armComposition(view);
						return;
					}
					const spec = this.pending;
					this.pending = null;
					if (!spec) return;
					this.apply(view, spec);
				}

				private shieldCovers(insertion: { from: number; text: string }): boolean {
					if (!this.shield) return false;
					const { from, to, text } = this.shield;
					if (insertion.from < from || insertion.from >= to) return false;
					return insertion.text === text || text.includes(insertion.text);
				}

				private placeOriginal(view: EditorView, from: number, to: number, original: string) {
					this.applying = true;
					this.last = null;
					this.top = false;
					try {
						view.dispatch({
							changes: { from, to, insert: original },
							selection: EditorSelection.cursor(from + original.length),
							annotations: [
								Transaction.addToHistory.of(false),
								isolateHistory.of('full'),
							],
						});
						this.shield = { from, to: from + original.length, text: original };
					} catch (error) {
						console.warn('Md Syntax Aliases: could not restore the typed character', error);
					} finally {
						this.applying = false;
					}
				}

				private insertOriginal(view: EditorView, at: number, text: string) {
					try {
						const doc = view.state.doc;
						const pos = Math.max(0, Math.min(at, doc.length));
						const end = Math.min(doc.length, pos + text.length);
						if (end - pos === text.length && doc.sliceString(pos, end) === text) {
							this.shield = { from: pos, to: end, text };
							return;
						}
						this.applying = true;
						view.dispatch({
							changes: { from: pos, insert: text },
							selection: EditorSelection.cursor(pos + text.length),
							annotations: [
								Transaction.addToHistory.of(false),
								isolateHistory.of('full'),
							],
						});
						this.shield = { from: pos, to: pos + text.length, text };
					} catch (error) {
						console.warn('Md Syntax Aliases: could not restore the typed character', error);
					} finally {
						this.applying = false;
					}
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
						this.top = true;
						this.shield = null;
						view.dispatch({
							changes: { from: spec.from, to: spec.to, insert: spec.insert },
							selection: EditorSelection.cursor(spec.from + spec.insert.length),
							annotations: aliasAnnotations(),
						});
					} catch (error) {
						this.last = null;
						this.top = false;
						console.warn('Md Syntax Aliases: replacement failed', error);
					} finally {
						this.applying = false;
					}
				}
			});

			codeMirrorWrapper.addExtension([
				aliasPlugin,
				Prec.highest(keymap.of([
					{
						key: 'Mod-z',
						preventDefault: true,
						run(view) {
							return view.plugin(aliasPlugin)?.undoAlias(view) ?? false;
						},
					},
					{
						key: 'Backspace',
						run(view) {
							return view.plugin(aliasPlugin)?.deleteAdjacent(view, true) ?? false;
						},
					},
					{
						key: 'Delete',
						run(view) {
							return view.plugin(aliasPlugin)?.deleteAdjacent(view, false) ?? false;
						},
					},
				])),
				Prec.highest(EditorView.domEventHandlers({
					beforeinput(event, view) {
						const inputType = (event as InputEvent).inputType;
						const plugin = view.plugin(aliasPlugin);
						if (!plugin) return false;
						if (inputType === 'deleteContentBackward' || inputType === 'deleteContentForward') {
							if (plugin.deleteAdjacent(view, inputType === 'deleteContentBackward')) {
								event.preventDefault();
								return true;
							}
						}
						if (inputType !== 'historyUndo' && inputType !== 'historyRedo') return false;
						if (!plugin.swallowHistory) return false;
						event.preventDefault();
						return true;
					},
				})),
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

function isHistoryUpdate(update: ViewUpdate): boolean {
	return update.transactions.some(tr =>
		tr.isUserEvent('undo') || tr.isUserEvent('redo') || tr.isUserEvent('select.undo') || tr.isUserEvent('select.redo'));
}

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
