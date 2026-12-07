// Ctrl+Z belongs to the field the caret is in.
//
// Chromium keeps one undo history for the whole window. Asked to undo while
// the caret is in a field that has nothing of its own to take back (the Find
// box, a number in Settings, the link box), it takes back the latest change
// anywhere in the window, and that is the document. Through 1.6.1 a Ctrl+Z
// in Settings undid writing in a document that was not even on screen.
//
// An undo or redo aimed at the document's text while the caret is somewhere
// else is refused here. Chromium asks before it acts (the "beforeinput"
// event) and leaves its history as it was when the answer is no, so the step
// is still there once the caret is back in the text.

const DOCUMENT_TEXT = ".ProseMirror, [data-editor-scroll] textarea";

/** Whether an undo or redo aimed at `target` must be refused while `focused` has the caret. */
export function refusesHistoryStep(inputType: string, target: Element | null, focused: Element | null): boolean {
  if (inputType !== "historyUndo" && inputType !== "historyRedo") return false;
  const text = target?.closest(DOCUMENT_TEXT);
  return !!text && !text.contains(focused);
}

export function installUndoGuard(root: Document = document): () => void {
  const guard = (event: Event) => {
    const { inputType, target } = event as InputEvent;
    if (!refusesHistoryStep(inputType, target instanceof Element ? target : null, root.activeElement)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  root.addEventListener("beforeinput", guard, true);
  return () => root.removeEventListener("beforeinput", guard, true);
}

/**
 * Where Edit > Undo and Redo (and Ctrl+Z, Ctrl+Y) go: "field" when the caret
 * is in a box outside the document's text, which then undoes its own typing;
 * otherwise "document".
 */
export function undoTarget(focused: Element | null): "field" | "document" {
  if (!focused || !focused.matches('input, textarea, [contenteditable="true"]')) return "document";
  return focused.closest("[data-editor-scroll]") ? "document" : "field";
}
