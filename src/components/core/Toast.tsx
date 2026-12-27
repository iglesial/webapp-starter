import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import './Toast.css';

export interface ToastProps {
  children: React.ReactNode;
  variant?: 'success' | 'danger' | 'info';
  onDismiss: () => void;
  // Long by toast standards on purpose: a toast often carries a result the
  // reader wants to read twice ("12 created, 58 updated"), and once it is
  // gone that report is lost.
  durationMs?: number;
}

const DEFAULT_DURATION_MS = 10_000;

// One fixed column for every toast, so two at once stack instead of covering
// each other. Exempt from a dialog's inert page: a toast raised while a dialog
// is open must still be announced.
function stackRoot(): HTMLElement {
  let root = document.getElementById('toast-stack');
  if (!root) {
    root = document.createElement('div');
    root.id = 'toast-stack';
    root.className = 'toast-stack';
    root.setAttribute('data-dialog-exempt', '');
    document.body.appendChild(root);
  }
  return root;
}

// Portalled to document.body rather than rendered in place. position: fixed is
// resolved against the nearest ancestor with a transform, filter or
// perspective — the navbar already uses backdrop-filter — so a toast rendered
// inside page content is one refactor away from being pinned inside a card
// instead of the viewport.
export function Toast({
  children,
  variant = 'success',
  onDismiss,
  durationMs = DEFAULT_DURATION_MS,
}: ToastProps) {
  const { t } = useTranslation();

  // Callers pass an inline arrow, so onDismiss is new on every parent render.
  // Through a ref, a render doesn't restart the countdown.
  const onDismissRef = useRef(onDismiss);
  useEffect(() => {
    onDismissRef.current = onDismiss;
  });

  // The countdown pauses while the reader is on the toast (pointer over it,
  // focus in it) or away (tab hidden), then resumes with the time left.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(() => document.hidden);
  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const remainingRef = useRef(durationMs);
  const paused = hovered || focused || hidden;
  useEffect(() => {
    if (paused) return;
    const startedAt = Date.now();
    const timer = window.setTimeout(() => onDismissRef.current(), remainingRef.current);
    return () => {
      window.clearTimeout(timer);
      remainingRef.current -= Date.now() - startedAt;
    };
  }, [paused]);

  return createPortal(
    <div
      className={`toast toast-${variant}`}
      role="status"
      aria-live="polite"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
    >
      <div className="toast-body">{children}</div>
      <button
        type="button"
        className="toast-close"
        onClick={onDismiss}
        // The toast is a report, not a control, so its close button is the only
        // thing here a screen reader needs named.
        aria-label={t('common.dismiss')}
      >
        ×
      </button>
    </div>,
    stackRoot(),
  );
}
