import React, { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';

// Adapted from React Bits Fade Content, using its mount-triggered fade.
export function FadeContent({ children, disabled, className }) {
  const target = useRef(null);

  useLayoutEffect(() => {
    if (disabled) return;
    const fade = gsap.fromTo(target.current, { opacity: 0 }, {
      opacity: 1,
      duration: 0.7,
      ease: 'power2.out',
    });
    return () => fade.revert();
  }, [disabled]);

  return <div ref={target} className={className} aria-hidden="true">{children}</div>;
}
