import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { topDialog } from '../../utils/interaction';
import { translate as tr } from '../../i18n';

export function Dialog({ label, className, onClose, children }) {
    const ref = useRef(null);

    useLayoutEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        dialog.querySelector('[data-initial-focus]')?.focus({ preventScroll: true });
        return () => dialog.close();
    }, []);

    return (
        <dialog
            className={`app-dialog ${className}`}
            ref={ref}
            aria-label={label}
            onCancel={event => { event.preventDefault(); onClose(); }}
            onClick={event => { if (event.target === event.currentTarget) onClose(); }}
        >
            {children}
        </dialog>
    );
}

export function PhotoPreview({ url, onClose }) {
    return (
        <Dialog className="lightbox-overlay" label={tr('照片预览')} onClose={onClose}>
            <button type="button" className="lightbox-close" aria-label={tr('关闭')} onClick={onClose}>✕</button>
            <img className="lightbox-img" src={url} alt={tr('照片预览')} />
        </Dialog>
    );
}

function observeDialogs(update) {
    const observer = new MutationObserver(update);
    observer.observe(document.body, { subtree: true, childList: true, attributeFilter: ['open'] });
    return () => observer.disconnect();
}

// 只在发出提示的原生弹窗内显示，避免旧提示遮住新打开的弹窗。
export function ToastLayer({ origin, children }) {
    const dialog = useSyncExternalStore(observeDialogs, topDialog);
    if (dialog && dialog !== origin) return null;
  return dialog ? createPortal(children, dialog) : children;
}
