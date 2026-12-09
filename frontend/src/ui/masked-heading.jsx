import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import './animated-design.css';

export const MaskedHeading = React.forwardRef(function MaskedHeading({
  as: Element = 'h1',
  lines = [],
  className = '',
  ...props
}, ref) {
  const reducedMotion = useReducedMotion();
  let wordIndex = 0;
  const visibleLines = lines.map(line => String(line));

  return <Element
    {...props}
    ref={ref}
    className={`masked-heading ${className}`.trim()}
    aria-label={visibleLines.join(' ')}
  >
    <span className="masked-heading-visual" aria-hidden="true">
      {visibleLines.map((line, lineIndex) => <span className="masked-heading-line" key={`${lineIndex}-${line}`}>
        {line.trim().split(/\s+/).filter(Boolean).map(word => {
          const delay = wordIndex++ * 0.075;
          return <span className="masked-heading-mask" key={`${lineIndex}-${wordIndex}`}>
            <motion.span
              className="masked-heading-word"
              initial={reducedMotion ? false : { y: '112%', opacity: 0.55, filter: 'blur(7px)' }}
              animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
              transition={{ duration: 0.56, delay: reducedMotion ? 0 : delay, ease: [0.22, 1, 0.36, 1] }}
            >{word}</motion.span>
          </span>;
        })}
      </span>)}
    </span>
  </Element>;
});
