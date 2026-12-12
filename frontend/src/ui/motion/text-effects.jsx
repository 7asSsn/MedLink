// StrokeText, GradientText and ScrollFloat: three small text entrances. Real text stays in the DOM and readable in every state.
import React, { useRef } from 'react';
import { useInView, useReducedMotionPref } from './use-motion';
import './motion.css';

/** Outline-to-fill entrance, once, when the heading scrolls into view. Resting state is ordinary solid text. */
export function StrokeText({ as: Element = 'h2', className = '', children, ...props }) {
  const ref = useRef(null);
  const reduced = useReducedMotionPref();
  const seen = useInView(ref);
  return <Element ref={ref} data-motion="stroke" data-play={seen && !reduced ? 'true' : 'false'}
    className={`motion-stroke ${className}`.trim()} {...props}>{children}</Element>;
}

/** One blue gradient sweep through a short phrase; the gradient is the text colour at both ends so it rests as plain text. */
export function GradientText({ className = '', children, ...props }) {
  const ref = useRef(null);
  const reduced = useReducedMotionPref();
  const seen = useInView(ref);
  return <span ref={ref} data-motion="gradient" data-play={seen && !reduced ? 'true' : 'false'}
    className={`motion-gradient ${className}`.trim()} {...props}>{children}</span>;
}

/** Gentle upward float for a secondary heading as it enters view (position only; text is never faded out). */
export function ScrollFloat({ as: Element = 'h2', className = '', children, ...props }) {
  const ref = useRef(null);
  const reduced = useReducedMotionPref();
  const seen = useInView(ref, { threshold: 0.4 });
  return <Element ref={ref} data-motion="float" data-in={seen || reduced ? 'true' : 'false'}
    className={`motion-float ${className}`.trim()} {...props}>{children}</Element>;
}
