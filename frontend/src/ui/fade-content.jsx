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

// Scroll-triggered variant of the React Bits fade. Never hide controls while
// waiting for IntersectionObserver, or take ownership of wheel/touch events.
export function useScrollFade(root, selector, disabled, refreshKey) {
  useLayoutEffect(() => {
    if (disabled || !root.current || !window.IntersectionObserver) return;
    const animations = new Set();
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        observer.unobserve(target);
        if (target.matches(':focus-within')) continue;
        const fade = gsap.fromTo(target, { opacity: 0.65, y: 10 }, {
          opacity: 1, y: 0, duration: 0.38, ease: 'power2.out',
          clearProps: 'opacity,transform',
        });
        animations.add(fade);
      }
    });
    root.current.querySelectorAll(selector).forEach(node => observer.observe(node));
    return () => {
      observer.disconnect();
      animations.forEach(animation => animation.revert());
    };
  }, [root, selector, disabled, refreshKey]);
}
