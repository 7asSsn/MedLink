// Carousel (swipe + visible controls, native scroll-snap) and CircularCarousel (demo ring with manual prev/next).
import React, { useEffect, useRef, useState } from 'react';
import './motion.css';

/** Wraps its children as a scroll-snap track. Swipe works natively; prev/next buttons and dots are always visible below the compact breakpoint
 *  (CSS decides where it is a carousel; on wide screens the children keep their own grid and the controls are hidden). */
export function Carousel({ label, className = '', trackClassName = '', children, previous = 'Previous', next = 'Next' }) {
  const track = useRef(null);
  const [index, setIndex] = useState(0);
  const count = React.Children.count(children);
  useEffect(() => {
    const el = track.current;
    if (!el) return undefined;
    const onScroll = () => {
      const step = el.firstElementChild ? el.firstElementChild.getBoundingClientRect().width + 12 : el.clientWidth;
      // In RTL, scrollLeft runs negative from the right edge: use its magnitude.
      setIndex(Math.max(0, Math.min(count - 1, Math.round(Math.abs(el.scrollLeft) / step))));
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, [count]);
  const go = direction => {
    const el = track.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = el.firstElementChild ? el.firstElementChild.getBoundingClientRect().width + 12 : el.clientWidth;
    const sign = getComputedStyle(el).direction === 'rtl' ? -1 : 1; // "next" is toward the reading end of the track
    el.scrollBy({ left: direction * sign * step, behavior: reduced ? 'auto' : 'smooth' });
  };
  return <div className={`motion-carousel ${className}`.trim()} data-motion="carousel" role="group" aria-roledescription="carousel" aria-label={label}>
    <div ref={track} className={`motion-carousel-track ${trackClassName}`.trim()}>{children}</div>
    <div className="motion-carousel-controls">
      <button type="button" aria-label={previous} disabled={index === 0} onClick={() => go(-1)}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="m10 3-5 5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
      <span className="motion-carousel-dots" aria-hidden="true">{Array.from({ length: count }, (_, i) => <i key={i} data-active={i === index}/>)}</span>
      <button type="button" aria-label={next} disabled={index === count - 1} onClick={() => go(1)}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
    </div>
  </div>;
}

/** Items sit on a shallow ring; manual prev/next (and arrow keys on the group) rotate it. Every item stays readable. */
export function CircularCarousel({ label, items, previous = 'Previous', next = 'Next', className = '' }) {
  const [active, setActive] = useState(0);
  const n = items.length;
  const turn = d => setActive(i => (i + d + n) % n);
  return <div className={`motion-ring ${className}`.trim()} data-motion="ring" role="group" aria-roledescription="carousel" aria-label={label}
    onKeyDown={e => {
      const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
      if (e.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) turn(1);
      if (e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) turn(-1);
    }}>
    <div className="motion-ring-stage">
      {items.map((item, i) => {
        let d = (i - active + n) % n; if (d > n / 2) d -= n;
        return <div key={i} className="motion-ring-item" data-offset={d} style={{ '--d': d }} aria-hidden={d !== 0 ? 'true' : undefined}>{item}</div>;
      })}
    </div>
    <div className="motion-carousel-controls">
      <button type="button" aria-label={previous} onClick={() => turn(-1)}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="m10 3-5 5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
      <span className="motion-carousel-dots" aria-hidden="true">{items.map((_, i) => <i key={i} data-active={i === active}/>)}</span>
      <button type="button" aria-label={next} onClick={() => turn(1)}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg></button>
    </div>
  </div>;
}
