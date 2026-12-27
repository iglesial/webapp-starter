import { useEffect, useRef, useState, type RefObject } from 'react';

// What a modal dialog does for the keyboard and screen readers (WAI-ARIA's
// dialog pattern): focus goes in when it opens, Tab and Shift+Tab stay inside,
// Escape closes it, focus goes back to what opened it, and everything outside
// is inert, so neither a screen reader's cursor nor a mouse reaches the page
// behind. Modal uses it; so can a drawer or any other dialog of your own.

const FIELD =
  'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled])';

const FOCUSABLE = [
  FIELD,
  'a[href]',
  'button:not([disabled])',
  'iframe',
  'audio[controls]',
  'video[controls]',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/** What Tab can reach inside `root`, in order. */
function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.closest('[inert], [hidden], [aria-hidden="true"]'),
  );
}

/**
 * Where focus goes when a dialog opens: its first field, else its first control
 * past the title bar, else the dialog itself. In a confirmation, put the safe
 * action first ("Cancel" before "Delete").
 */
function initialFocus(root: HTMLElement): HTMLElement {
  const items = focusables(root);
  const body = root.querySelector('[data-dialog-body]');
  return (
    items.find((el) => el.matches(FIELD)) ?? items.find((el) => body?.contains(el)) ?? items[0] ?? root
  );
}

/**
 * Makes everything outside `node` inert: at each level up to <body>, the
 * siblings of the branch that holds it. `data-dialog-exempt` opts out (the
 * toast stack, which must still be announced). Returns the undo, which touches
 * only what this call changed, so a nested dialog leaves the outer one's page
 * inert.
 */
function inertOutside(node: HTMLElement): () => void {
  const changed: Element[] = [];
  let branch: Element = node;
  while (branch !== document.body && branch.parentElement) {
    for (const sibling of branch.parentElement.children) {
      if (sibling === branch || sibling.matches('[inert], [data-dialog-exempt], script, style')) {
        continue;
      }
      sibling.setAttribute('inert', '');
      changed.push(sibling);
    }
    branch = branch.parentElement;
  }
  return () => changed.forEach((el) => el.removeAttribute('inert'));
}

function trapTab(event: KeyboardEvent, root: HTMLElement) {
  const items = focusables(root);
  const first = items[0] ?? root;
  const last = items.at(-1) ?? root;
  const active = document.activeElement;
  const outside = !root.contains(active);
  if (event.shiftKey ? outside || active === first || active === root : outside || active === last) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}

// The dialogs open now, innermost last. Keys are heard on the document rather
// than on the dialog because focus can leave it without the user moving: a
// focused button that becomes disabled ("Deleting…") drops focus to <body>.
const openDialogs: HTMLElement[] = [];

/** While `open`, keeps the keyboard inside the dialog `ref` points to. */
export function useDialogFocus(
  ref: RefObject<HTMLElement | null>,
  open: boolean,
  onClose: () => void,
) {
  // Read while rendering the opening: by the time effects run, an autoFocus
  // field inside the dialog has already taken focus.
  const [opener, setOpener] = useState<Element | null>(null);
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOpener(document.activeElement);
  }

  // Callers pass inline arrows; a new one must not re-run the effect below.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const root = ref.current;
    if (!open || !root) return;

    openDialogs.push(root);
    if (!root.contains(document.activeElement)) initialFocus(root).focus();
    const undoInert = inertOutside(root);

    const onKeyDown = (event: KeyboardEvent) => {
      // Only the innermost dialog reacts. preventDefault marks the key as
      // used, so the dialog under it does not close on the same press.
      if (event.defaultPrevented || event.isComposing || openDialogs.at(-1) !== root) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      } else if (event.key === 'Tab') {
        trapTab(event, root);
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      openDialogs.splice(openDialogs.indexOf(root), 1);
      undoInert();
      // Back to the opener, unless the dialog's own action moved focus
      // elsewhere. The opener can be gone (a row deleted from this dialog).
      const active = document.activeElement;
      const nobodyElse = !active || active === document.body || root.contains(active);
      if (nobodyElse && opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [open, ref, opener]);
}
