import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import './animated-design.css';
import './global-cursor.css';

const editableTarget = target => target instanceof Element && target.closest(
  // The numeric scrubber keeps its native ew-resize cursor instead of the custom ring.
  '[data-native-cursor], .measurement-scrubber, textarea, [contenteditable="true"], [role="textbox"], input:not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="file"])',
);

const interactiveTarget = target => target instanceof Element && target.closest(
  'a, button, [role="button"], summary, [data-background-box="true"]',
);

export function GlobalCursor() {
  const cursorRef = useRef(null);

  useEffect(() => {
    const cursor = cursorRef.current;
    const root = document.documentElement;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!cursor) return undefined;

    const moveX = gsap.quickTo(cursor, 'x', { duration: 0.18, ease: 'power3.out' });
    const moveY = gsap.quickTo(cursor, 'y', { duration: 0.18, ease: 'power3.out' });

    function hide() {
      root.classList.remove('medlink-custom-cursor');
      cursor.dataset.visible = 'false';
      cursor.dataset.hovering = 'false';
      cursor.dataset.pressed = 'false';
    }

    function move(event) {
      if ((event.pointerType && !['mouse', 'pen'].includes(event.pointerType))
        || !finePointer.matches || reducedMotion.matches || editableTarget(event.target)) {
        hide();
        return;
      }
      root.classList.add('medlink-custom-cursor');
      cursor.dataset.visible = 'true';
      cursor.dataset.hovering = interactiveTarget(event.target) ? 'true' : 'false';
      moveX(event.clientX);
      moveY(event.clientY);
    }

    function press() {
      if (cursor.dataset.visible === 'true') cursor.dataset.pressed = 'true';
    }

    function release() {
      cursor.dataset.pressed = 'false';
    }

    function reset() {
      hide();
    }

    function motionChanged() {
      if (!finePointer.matches || reducedMotion.matches) hide();
    }

    function pointerLeavesWindow(event) {
      if (!event.relatedTarget) reset();
    }

    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', press, { passive: true });
    window.addEventListener('pointerup', release, { passive: true });
    window.addEventListener('pointerout', pointerLeavesWindow, { passive: true });
    window.addEventListener('blur', reset);
    finePointer.addEventListener('change', motionChanged);
    reducedMotion.addEventListener('change', motionChanged);

    return () => {
      hide();
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', press);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointerout', pointerLeavesWindow);
      window.removeEventListener('blur', reset);
      finePointer.removeEventListener('change', motionChanged);
      reducedMotion.removeEventListener('change', motionChanged);
    };
  }, []);

  return <div ref={cursorRef} className="medlink-cursor" data-visible="false" data-hovering="false" data-pressed="false" aria-hidden="true">
    <span className="medlink-cursor-ring"><span className="medlink-cursor-dot"/></span>
  </div>;
}
