import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useUi } from '../lib/ui';
import { Icon } from './Icon';

/** A small window over the page. Escape and the close button both call `onClose`. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { T } = useUi();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="row">
        <h2 id={titleId} className="gr">
          {title}
        </h2>
        <button type="button" className="ib" onClick={onClose} aria-label={T('বন্ধ করুন', 'Close')}>
          <Icon name="x" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
