// Adapted from React Bits ScrollReveal (David H. / reactbits.dev), fade mode.
// Keep the host heading/paragraph and natural whitespace for Arabic and English.
import React, { useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export function ScrollReveal({ children }) {
  const root = useRef(null);
  useLayoutEffect(() => {
    const el = root.current;
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const words = Array.from(el.children);
      if (!words.length) return;
      // Finish before the mobile navigation and clamp short pages to their end.
      const trigger = ScrollTrigger.create({
        trigger: el,
        start: 'top 97%',
        end: 'clamp(top 76%)',
        onRefresh: paint,
        onUpdate: paint,
      });
      function paint(self) {
        const progress = ScrollTrigger.maxScroll(window) <= 1 ? 1 : self.progress;
        const step = Math.min(0.08, 0.5 / words.length);
        words.forEach((word, i) => {
          const t = Math.min(1, Math.max(0, (progress - i * step) / (1 - (words.length - 1) * step)));
          word.style.opacity = t >= 1 ? '' : (0.42 + 0.58 * t).toFixed(3);
          word.style.filter = t >= 1 ? '' : 'blur(' + (2 * (1 - t)).toFixed(2) + 'px)';
        });
      }
      paint(trigger);
      const observer = new ResizeObserver(() => trigger.refresh());
      observer.observe(document.body);
      return () => {
        observer.disconnect();
        words.forEach(word => { word.style.opacity = ''; word.style.filter = ''; });
      };
    });
    return () => media.revert();
  }, [children]);

  return <span ref={root} className="home-scroll-reveal">{children.split(/(\s+)/).map((part, i) =>
    part.trim() ? <span key={i}>{part}</span> : part)}</span>;
}
