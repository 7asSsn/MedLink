import React, { useEffect, useRef } from 'react';
import { createNoise3D } from 'simplex-noise';

const layers = [
  { color: '#BDDCF69e', crest: 0.10, rise: 0.62 },
  { color: '#E6F2FF73', crest: 0.20, rise: 0.50 },
  { color: '#9FCBF545', crest: 0.30, rise: 0.34 },
];

// Adapted from Aceternity UI Wavy Background. Draw two filled curves in the
// sidebar's own bounds using the original canvas and 3D noise approach.
export function WavyBackground({ paused }) {
  const canvasRef = useRef(null);
  const noiseRef = useRef(null);
  const time = useRef(0);
  const pointer = useRef({ x: 0.5, y: 0.5, strength: 0, targetX: 0.5, targetY: 0.5, targetStrength: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    if (!context) return;
    const noise = noiseRef.current ??= createNoise3D();
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let lastTime;
    let width = 0;
    let height = 0;

    function draw() {
      context.clearRect(0, 0, width, height);
      layers.forEach(({ color, crest, rise }, index) => {
        context.beginPath();
        context.moveTo(0, height);
        const points = Math.ceil(width / 4);
        for (let point = 0; point <= points; point++) {
          const x = point / points;
          const slope = 1 - x * x * (3 - 2 * x);
          const influence = Math.exp(-Math.pow((x - pointer.current.x) / 0.075, 2)) * pointer.current.strength;
          const pointerLift = (pointer.current.y - 0.5) * height * 0.06 * influence;
          const pointerRipple = Math.sin((x - pointer.current.x) * 54 + time.current * 4 + index) * Math.min(18, height * 0.04) * influence;
          const drift = noise(x * 1.2, index * 0.6, time.current) * Math.min(36, height * 0.1);
          context.lineTo(x * width, height * (crest + rise * slope) + drift + pointerLift + pointerRipple);
        }
        context.lineTo(width, height);
        context.closePath();
        context.fillStyle = color;
        context.fill();
      });
      if (pointer.current.strength > 0.01) {
        const glow = context.createRadialGradient(
          pointer.current.x * width, pointer.current.y * height, 0,
          pointer.current.x * width, pointer.current.y * height, Math.min(width, height) * 0.52,
        );
        glow.addColorStop(0, `rgba(88, 165, 255, ${pointer.current.strength * 0.14})`);
        glow.addColorStop(0.55, `rgba(88, 165, 255, ${pointer.current.strength * 0.045})`);
        glow.addColorStop(1, 'rgba(88, 165, 255, 0)');
        context.fillStyle = glow;
        context.fillRect(0, 0, width, height);

      }
    }

    function animate(timestamp) {
      if (lastTime !== undefined) time.current += Math.min(timestamp - lastTime, 40) * 0.0003;
      lastTime = timestamp;
      pointer.current.x += (pointer.current.targetX - pointer.current.x) * 0.09;
      pointer.current.y += (pointer.current.targetY - pointer.current.y) * 0.09;
      pointer.current.strength += (pointer.current.targetStrength - pointer.current.strength) * 0.08;
      draw();
      frame = requestAnimationFrame(animate);
    }

    function movePointer(event) {
      if (paused || reducedMotion.matches) return;
      const bounds = canvas.getBoundingClientRect();
      const isInside = event.clientX >= bounds.left && event.clientX <= bounds.right
        && event.clientY >= bounds.top && event.clientY <= bounds.bottom;
      pointer.current.targetStrength = isInside ? 1 : 0;
      if (isInside) {
        pointer.current.targetX = (event.clientX - bounds.left) / bounds.width;
        pointer.current.targetY = (event.clientY - bounds.top) / bounds.height;
      }
    }

    function resetPointer(event) {
      if (!event.relatedTarget) pointer.current.targetStrength = 0;
    }

    function handleMotionChange() {
      if (paused || reducedMotion.matches) {
        pointer.current.targetStrength = 0;
        pointer.current.strength = 0;
      }
      resize();
    }

    function resize() {
      cancelAnimationFrame(frame);
      lastTime = undefined;
      ({ width, height } = canvas.getBoundingClientRect());
      if (!width || !height) return;
      const scale = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.ceil(width * scale);
      canvas.height = Math.ceil(height * scale);
      context.setTransform(scale, 0, 0, scale, 0, 0);
      draw();
      if (!paused && !reducedMotion.matches) frame = requestAnimationFrame(animate);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener('pointermove', movePointer, { passive: true });
    window.addEventListener('pointerout', resetPointer, { passive: true });
    window.addEventListener('blur', resetPointer);
    reducedMotion.addEventListener('change', handleMotionChange);
    resize();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('pointermove', movePointer);
      window.removeEventListener('pointerout', resetPointer);
      window.removeEventListener('blur', resetPointer);
      reducedMotion.removeEventListener('change', handleMotionChange);
    };
  }, [paused]);

  return <canvas ref={canvasRef} className="assessment-wave-canvas"/>;
}
