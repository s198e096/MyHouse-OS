import { useEffect, useRef } from "react";

const FOCUSABLE = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

// Shared keyboard contract for any dialog-like overlay: traps Tab inside
// `containerRef`, closes on Escape, and returns focus to whatever opened it.
// The initial focus-steal is deferred a frame: opening from a key press
// (e.g. Enter) leaves that key's keyup still in flight, and focusing a
// control synchronously could put it under that keyup before the event
// finishes - which browsers read as activating whatever just got focused.
export function useFocusTrap(active, onClose, containerRef) {
  const openerRef = useRef(null);

  useEffect(() => {
    if (!active) return;
    openerRef.current = document.activeElement;
    const container = containerRef.current;
    const raf = requestAnimationFrame(() => {
      const focusable = container?.querySelectorAll(FOCUSABLE);
      (focusable?.[0] || container)?.focus();
    });

    function onKeyDown(e) {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !container) return;
      const items = container.querySelectorAll(FOCUSABLE);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKeyDown, true);
      openerRef.current?.focus?.();
    };
  }, [active, onClose, containerRef]);
}
