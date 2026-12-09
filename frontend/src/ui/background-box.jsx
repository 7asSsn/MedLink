import React, { useRef } from 'react';
import './background-box.css';

export function BackgroundBox({ as: Element = 'div', className = '', children, ...props }) {
  const boxRef = useRef(null);

  function trackPointer(event) {
    if (event.pointerType === 'touch' || !boxRef.current) return;
    const bounds = boxRef.current.getBoundingClientRect();
    boxRef.current.style.setProperty('--box-pointer-x', `${event.clientX - bounds.left}px`);
    boxRef.current.style.setProperty('--box-pointer-y', `${event.clientY - bounds.top}px`);
  }

  return <Element
    {...props}
    ref={boxRef}
    className={`background-box star-border ${className}`.trim()}
    onPointerMove={trackPointer}
    data-background-box="true"
  >{children}</Element>;
}
