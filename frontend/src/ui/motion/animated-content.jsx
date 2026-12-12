// AnimatedContent / AnimatedList rows: a short one-time reveal. Content is never hidden: it is fully opaque and starts
// 10px low, stays fully interactive the whole time, and settles in well under half a second.
import React, { useRef } from 'react';
import { useInView, useReducedMotionPref } from './use-motion';
import './motion.css';

export const AnimatedContent = React.forwardRef(function AnimatedContent({ as: Element = 'div', delay = 0, className = '', style, children, ...props }, forwarded) {
  const local = useRef(null);
  const reduced = useReducedMotionPref();
  const seen = useInView(local, { threshold: 0.1 });
  const ref = node => { local.current = node; if (typeof forwarded === 'function') forwarded(node); else if (forwarded) forwarded.current = node; };
  return <Element ref={ref} data-motion="reveal" data-in={seen || reduced ? 'true' : 'false'}
    className={`motion-reveal ${className}`.trim()} style={{ ...style, '--motion-delay': `${delay}ms` }} {...props}>{children}</Element>;
});

/** Rows of a list reveal with a short stagger (capped so long lists do not queue up). */
export function AnimatedListRow({ index = 0, ...props }) {
  return <AnimatedContent delay={Math.min(index, 6) * 45} {...props}/>;
}
