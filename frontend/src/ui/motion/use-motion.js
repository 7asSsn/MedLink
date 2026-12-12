// Shared guards for every MedLink motion effect. All effects are our own implementations,
// inspired by the React Bits catalogue (https://reactbits.dev, MIT + Commons Clause); no React Bits source is copied here.
// Rules every effect follows: static fallback under prefers-reduced-motion, never hide labels or actions,
// pause when off screen, stop requestAnimationFrame when finished. Never import this from the public /e/ responder view.
import { useEffect, useState } from 'react';

const query = q => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(q).matches;

function useMedia(q, initial) {
  const [matches, setMatches] = useState(() => (typeof window === 'undefined' ? initial : query(q)));
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const list = window.matchMedia(q);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [q]);
  return matches;
}

export const useReducedMotionPref = () => useMedia('(prefers-reduced-motion: reduce)', false);
export const useFinePointer = () => useMedia('(hover: hover) and (pointer: fine)', false);

/** True once the element has entered the viewport (and stays true when `once`). Without IntersectionObserver it is true at once. */
export function useInView(ref, { once = true, threshold = 0.25 } = {}) {
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(entries => {
      const hit = entries.some(entry => entry.isIntersecting);
      if (hit) { setSeen(true); if (once) observer.disconnect(); } else if (!once) setSeen(false);
    }, { threshold });
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref, once, threshold]);
  return seen;
}

/** True for ~`ms` after `enabled` becomes true (also on first render when already enabled): drives one-shot sweeps. */
export function useOnceWhenEnabled(enabled, ms = 1100) {
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!enabled) return undefined;
    setPlaying(true);
    const timer = setTimeout(() => setPlaying(false), ms);
    return () => clearTimeout(timer);
  }, [enabled, ms]);
  return playing;
}
