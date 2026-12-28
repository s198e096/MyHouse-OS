import { useRef } from "react";
import { X } from "lucide-react";
import { useFocusTrap } from "../lib/useFocusTrap.js";

// Home's desktop chrome for a pushed screen: a right-anchored panel over a
// dimmed (still-visible) binder, instead of the legacy mobile app-shell.
// Each screen's own content and back-link are unchanged - this only adds
// the keyboard/focus handling a modal needs (trap, Escape, return focus),
// since every screen in here already supplies its own visible "back" exit.
export default function OverlayPanel({ open, onClose, wide, label, children }) {
  const panelRef = useRef(null);
  useFocusTrap(open, onClose, panelRef);

  if (!open) return null;

  return (
    <div className="overlay-panel-backdrop" onClick={onClose}>
      <div
        ref={panelRef}
        className={`overlay-panel${wide ? " overlay-panel-wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} aria-label="Close" className="overlay-panel-close">
          <X size={18} color="#78716c" />
        </button>
        <div className="overlay-panel-content">{children}</div>
      </div>
    </div>
  );
}
