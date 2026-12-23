import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';

const EDGE = 12; // smallest gap to the window's edge
const GAP = 8; // between the "?" and its tip

// "?" tooltip for mouse, touch and keyboard: hover or keyboard focus shows it, a
// click or tap pins it, and Escape, scrolling, blur or a second tap closes it.
// The tip hangs from <body>, because inside a card or the scrolling sidebar it
// would be cut off by their edges. On a phone the CSS turns it into a sheet at
// the bottom. stopPropagation keeps the tap from firing the parent's handler
// (e.g. a group header).
export const Info = ({ text }) => {
  const id = useId();
  const anchor = useRef(null);
  const tip = useRef(null);
  const [hover, setHover] = useState(false);
  const [open, setOpen] = useState(false);
  const shown = hover || open;

  const close = () => {
    setHover(false);
    setOpen(false);
  };
  const toggle = (e) => {
    e.stopPropagation();
    e.preventDefault();
    setOpen((o) => !o);
  };

  useLayoutEffect(() => {
    if (!shown) return;
    const a = anchor.current.getBoundingClientRect();
    const { offsetWidth: w, offsetHeight: h, style } = tip.current;
    const centred = a.left + a.width / 2 - w / 2;
    const above = a.top - GAP - h;
    style.left = `${Math.max(EDGE, Math.min(centred, document.documentElement.clientWidth - w - EDGE))}px`;
    style.top = `${above >= EDGE ? above : a.bottom + GAP}px`;
  }, [shown, text]);

  useEffect(() => {
    if (!shown) return;
    const onKey = (e) => e.key === 'Escape' && close();
    // Capture: the sidebar scrolls on its own and its scroll events don't bubble.
    window.addEventListener('scroll', close, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [shown]);

  return (
    <span
      ref={anchor}
      className="info"
      role="button"
      aria-label="Ayuda"
      aria-expanded={shown}
      aria-describedby={shown ? id : undefined}
      tabIndex={0}
      onClick={toggle}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && toggle(e)}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={(e) => e.target.matches(':focus-visible') && setOpen(true)}
      onBlur={close}
    >
      <HelpCircle />
      {shown &&
        createPortal(
          <span
            ref={tip}
            id={id}
            role="tooltip"
            className="info-tip"
            dangerouslySetInnerHTML={{ __html: text }}
          />,
          document.body,
        )}
    </span>
  );
};
