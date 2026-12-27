import { useTranslation } from 'react-i18next';
import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useDialogFocus } from './dialogFocus';
import './Modal.css';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  size?: 'small' | 'medium' | 'large';
}

// How many modals are open. The first one locks the page's scroll and the last
// one to close unlocks it, whatever order they close in.
let openCount = 0;

function lockPageScroll(): () => void {
  openCount += 1;
  document.body.style.overflow = 'hidden';
  return () => {
    openCount -= 1;
    if (openCount === 0) document.body.style.overflow = '';
  };
}

// Portalled to <body>: opened from inside a sticky or transformed container,
// its z-index would only compete within that container. React events still
// bubble through a portal, so the overlay stops submit: a form in the dialog
// must not also submit a form around the component that opened it.
export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  size = 'medium',
}) => {
  const { t } = useTranslation();
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, isOpen, onClose);

  useEffect(() => (isOpen ? lockPageScroll() : undefined), [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div className="modal-overlay" onClick={onClose} onSubmit={(e) => e.stopPropagation()}>
      <div
        ref={dialogRef}
        className={`modal-content modal-${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <div className="modal-header">
            <h2 className="modal-title" id={titleId}>
              {title}
            </h2>
            <button
              type="button"
              className="modal-close"
              onClick={onClose}
              aria-label={t('common.close')}
            >
              ×
            </button>
          </div>
        )}
        <div className="modal-body" data-dialog-body>
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
};
