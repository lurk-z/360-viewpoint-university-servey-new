'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';

interface ModalDialogProps {
  readonly open: boolean;
  readonly titleId: string;
  readonly wide?: boolean;
  readonly media?: boolean;
  readonly className?: string;
  readonly closeLabel?: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

export function ModalDialog({
  open,
  titleId,
  wide = false,
  media = false,
  className,
  closeLabel = 'Close',
  onClose,
  children
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    if (!dialog.open) dialog.showModal();
    // Close before a lazy dialog unmounts so the browser restores opener focus.
    return () => { if (dialog.open) dialog.close(); };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className={`app-dialog${wide ? ' app-dialog--wide' : ''}${media ? ' app-dialog--media' : ''}${className ? ` ${className}` : ''}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={`dialog-card${media ? ' dialog-card--media' : ''}`}>
        <button className="dialog-close close-icon" type="button" aria-label={closeLabel} onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
        {children}
      </div>
    </dialog>
  );
}
