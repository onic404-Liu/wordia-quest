import React, { useEffect, useId, useRef } from 'react';
import { PixelIcon } from '../art/spriteLoader.js';
import { stopSpeech } from '../utils/audio.js';

export default function StoryDialog({
  open,
  onClose,
  title,
  iconName = 'book',
  maxWidth = '860px',
  lightDismiss = true,
  children,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback for browsers without native <dialog closedby="any"> when lightDismiss is enabled
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!lightDismiss || !dialog || 'closedBy' in HTMLDialogElement.prototype) return undefined;

    const outside = (e, dlg) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const onDown = (e) => {
      pressedOutside = dialog.open && outside(e, dialog);
    };
    const onUp = (e) => {
      if (pressedOutside && dialog.open && outside(e, dialog)) {
        dialog.close();
      }
      pressedOutside = false;
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, [lightDismiss]);

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    stopSpeech();
    onClose?.();
  };

  return (
    <dialog
      ref={dialogRef}
      className="story-dialog"
      style={{ '--dialog-max-w': maxWidth }}
      aria-labelledby={titleId}
      closedby={lightDismiss ? 'any' : 'closerequest'}
      onClose={handleClose}
    >
      <div className="story-dialog-inner">
        <header className="story-dialog-header">
          <div className="story-dialog-title-wrap">
            <PixelIcon name={iconName} size={28} />
            <h1 id={titleId} className="story-dialog-title">
              {title}
            </h1>
          </div>
          <button
            type="button"
            className="pixel-btn pixel-btn-sm pixel-btn-danger"
            onClick={() => dialogRef.current?.close()}
            aria-label="關閉視窗"
          >
            <PixelIcon name="cross" size={18} />
            <span>關閉</span>
          </button>
        </header>
        <div className="story-dialog-body">{children}</div>
      </div>
    </dialog>
  );
}
