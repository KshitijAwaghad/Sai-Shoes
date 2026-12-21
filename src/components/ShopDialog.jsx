import { useId, useLayoutEffect, useRef } from "react";
import { Icon } from "./Brand";

export default function ShopDialog({ title, children, onClose, className = "" }) {
  const ref = useRef(null);
  const id = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className={"shop-dialog " + className} aria-labelledby={id}
      onCancel={(e) => { e.stopPropagation(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="dialog-content">
        <header><h2 id={id}>{title}</h2>
          <button type="button" className="nav-icon" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
