import React, { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// Adapted from React Bits Scroll Reveal for semantic landing page headings.
export function ScrollReveal({ id, children }) {
  const heading = useRef(null);
  useEffect(() => {
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const element = heading.current;
      const reveal = gsap.timeline({
        scrollTrigger: { trigger: element, start: 'top 94%', end: 'top 65%', scrub: true },
        defaults: { duration: .8, ease: 'none' },
      });
      reveal.fromTo(element, { rotation: 3, transformOrigin: '0% 50%' }, { rotation: 0 }, 0);
      reveal.fromTo(element.querySelectorAll('[data-reveal-word]'),
        { opacity: .1, filter: 'blur(4px)' },
        { opacity: 1, filter: 'blur(0px)', stagger: .05 }, 0);
    });
    return () => media.revert();
  }, [children]);

  return <h2 id={id} ref={heading}>{children.split(/(\s+)/).map((part, index) =>
    /\S/.test(part) ? <span key={index} data-reveal-word="" style={{ display: 'inline-block' }}>{part}</span> : part
  )}</h2>;
}
