import React, { useEffect, useRef } from 'react';
import { appPath } from '../paths';
import { useLanguage } from '../i18n';
import { useReducedMotionPref, useInView } from './motion/use-motion';

export default function AnatomyPulse() {
  const box = useRef(null);
  const canvas = useRef(null);
  const visible = useInView(box, { once: true, threshold: 0.25 });
  const reduced = useReducedMotionPref();
  const ar = useLanguage() === 'ar';
  useEffect(() => {
    if (!visible) return;
    const el = canvas.current;
    const controller = new AbortController();
    const { signal } = controller;
    function fallback() {
      if (signal.aborted) return;
      el.dataset.phase = 'fallback';
      el.style.opacity = '0';
      box.current.style.backgroundImage =
        'url(' + appPath('/design/goldman/PulseTurn.png') + ')';
      controller.abort();
    }
    el.addEventListener('webglcontextlost', fallback, { signal });
    import('./pulse-renderer')
      .then(({ mount }) => {
        if (!signal.aborted)
          return mount(
            el,
            appPath('/design/goldman/Goldman.glb'),
            reduced,
            signal,
          );
      })
      .catch(fallback);
    return () => controller.abort();
  }, [visible, reduced]);
  return (
    <div
      className="anatomy-spin"
      ref={box}
      role="img"
      aria-label={ar ? 'رسم تشريحي للجسم' : 'Body illustration'}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minWidth: 0,
        minHeight: 0,
        pointerEvents: 'auto',
        touchAction: 'pan-y',
        background: 'center / contain no-repeat',
      }}
    >
      <canvas
        ref={canvas}
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          maskImage: 'linear-gradient(black 77%,transparent 100%)',
        }}
      />
    </div>
  );
}
