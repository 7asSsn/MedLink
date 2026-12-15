import React, { useEffect, useRef, useState } from 'react';
import { appPath } from '../paths';
import { linkFerrofluidProgram } from './ferrofluid';
import { useInView, useReducedMotionPref } from './motion/use-motion';
import { ANATOMY_BOUND_FRAGMENT, ANATOMY_RENDER_FRAGMENT, ANATOMY_SIM_FRAGMENT } from './anatomy-ferrofluid-shader';
import './anatomy-ferrofluid.css';
import { useT } from '../i18n';

const size = [80, 108];
const artUrl = appPath('/design/anatomy-surface/anatomy.webp');
const textureUrls = ['turn-color.webp', 'turn-mask.png', 'turn-depth.png', 'turn-normal.webp', 'turn-contours.png']
  .map(file => appPath(`/design/anatomy-surface/${file}`));

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}

function startRenderer(gl, canvas, images, controls, rendered) {
  const textures = [];
  const buffers = [];
  const programs = [];
  const vao = gl.createVertexArray();
  const vertices = gl.createBuffer();
  const release = () => {
    textures.forEach(texture => gl.deleteTexture(texture));
    buffers.forEach(buffer => gl.deleteFramebuffer(buffer));
    programs.forEach(({ program }) => gl.deleteProgram(program));
    gl.deleteVertexArray(vao);
    gl.deleteBuffer(vertices);
  };
  const makeProgram = fragment => {
    const linked = linkFerrofluidProgram(gl, fragment);
    if (!linked) throw new Error('Anatomy shader did not link');
    programs.push(linked);
    return linked;
  };
  const makeTexture = filter => {
    const texture = gl.createTexture();
    textures.push(texture);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  };
  const floatBuffer = Boolean(gl.getExtension('EXT_color_buffer_float'));
  const target = (width, height) => {
    const texture = makeTexture(gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, floatBuffer ? gl.RGBA16F : gl.RGBA8, width, height, 0,
      gl.RGBA, floatBuffer ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    const framebuffer = gl.createFramebuffer();
    buffers.push(framebuffer);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Anatomy framebuffer unavailable');
    }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { framebuffer, texture, width, height };
  };
  const bind = (texture, unit, uniform) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(uniform, unit);
  };
  let sim, bounds, render, state, bound, maps;
  try {
    sim = makeProgram(ANATOMY_SIM_FRAGMENT);
    bounds = makeProgram(ANATOMY_BOUND_FRAGMENT);
    render = makeProgram(ANATOMY_RENDER_FRAGMENT);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    maps = images.map(image => {
      const texture = makeTexture(gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      return texture;
    });
    state = [target(...size), target(...size)];
    bound = target(size[0] / 2, size[1] / 2);
  } catch (error) {
    release();
    throw error;
  }

  function pass(pipeline, output, width, height) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, output);
    gl.viewport(0, 0, width, height);
    gl.useProgram(pipeline.program);
    return pipeline.uniforms;
  }

  let read = 0;
  let time = 0;
  let first = true;
  let view = -1;
  const cursor = { x: .5, y: .47, force: 0 };
  const draw = dt => {
    time += dt;
    const turn = (1 + time * .70) % 8;
    const nextView = Math.floor(turn);
    if (view !== nextView) {
      view = nextView;
      canvas.dataset.view = String(view);
    }
    const pointer = controls.current;
    const follow = 1 - Math.exp(-11 * dt);
    cursor.x += (pointer.x - cursor.x) * follow;
    cursor.y += (pointer.y - cursor.y) * follow;
    cursor.force += ((pointer.inside ? 1 : 0) - cursor.force) * follow;
    pointer.pulseAge += dt;

    const next = state[1 - read];
    const su = pass(sim, next.framebuffer, ...size);
    bind(state[read].texture, 0, su.uState);
    bind(maps[1], 1, su.uSilhouetteMask);
    gl.uniform2f(su.uSurfaceSize, ...size);
    gl.uniform1f(su.uTurn, turn);
    gl.uniform2f(su.uGridOrigin, 0, 0);
    gl.uniform1f(su.uCell, 1);
    gl.uniform1f(su.uDt, dt);
    gl.uniform1f(su.uTime, time);
    gl.uniform2f(su.uFlow, .16, .3);
    gl.uniform1f(su.uTurbulence, .48);
    gl.uniform1f(su.uMagnetism, .54);
    gl.uniform1f(su.uFieldScale, 3.6);
    gl.uniform2f(su.uSeed, 4, 7);
    gl.uniform4f(su.uCursor, cursor.x * size[0], cursor.y * size[1], cursor.force * .94, 12);
    gl.uniform4f(su.uPulse, pointer.pulseX * size[0], pointer.pulseY * size[1], pointer.pulseAge, pointer.pulseAge < 1.8 ? .68 : 0);
    gl.uniform1f(su.uPulseSpeed, 28);
    gl.uniform1f(su.uPulseWidth, 2.1);
    gl.uniform3f(su.uIntro, 0, 0, 180);
    gl.uniform1f(su.uSpikeHeight, .84);
    gl.uniform1f(su.uMound, .15);
    gl.uniform1f(su.uStiffness, 135);
    gl.uniform1f(su.uDamping, 15);
    gl.uniform1f(su.uSettle, floatBuffer ? 0 : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    read = 1 - read;

    const bu = pass(bounds, bound.framebuffer, bound.width, bound.height);
    bind(next.texture, 0, bu.uState);
    gl.uniform2f(bu.uGridOrigin, 0, 0);
    gl.uniform1f(bu.uCell, 1);
    gl.uniform2f(bu.uStateSize, ...size);
    gl.uniform1f(bu.uBoundCell, 2);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const ru = pass(render, null, canvas.width, canvas.height);
    bind(next.texture, 0, ru.uField);
    bind(bound.texture, 1, ru.uBound);
    bind(maps[0], 2, ru.uAnatomyTexture);
    bind(maps[1], 3, ru.uSilhouetteMask);
    bind(maps[2], 4, ru.uDepthMap);
    bind(maps[3], 5, ru.uNormalMap);
    bind(maps[4], 6, ru.uContours);
    gl.uniform2f(ru.uResolution, canvas.width, canvas.height);
    gl.uniform3f(ru.uCursor, cursor.x, cursor.y, cursor.force);
    gl.uniform1f(ru.uTime, time);
    gl.uniform1f(ru.uTurn, turn);
    gl.uniform1f(ru.uDisplacementStrength, .028);
    gl.uniform1f(ru.uMagneticStrength, .88);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (first) { first = false; rendered(); }
  };
  return { draw, release };
}

// `still`: show the static artwork only (no WebGL turntable, so nothing to pause). Owner decision 2026-12-14 for Home.
export default function AnatomyFerrofluid({ still = false }) {
  const box = useRef(null);
  const canvas = useRef(null);
  const controls = useRef({ x: .5, y: .47, inside: false, pulseX: 0, pulseY: 0, pulseAge: 9 });
  const reduced = useReducedMotionPref() || still;
  const visible = useInView(box, { once: false, threshold: .025 });
  const [live, setLive] = useState(false);
  const [paused, setPaused] = useState(false);
  const t = useT();
  const running = useRef(false);
  const wakeRef = useRef(null);
  running.current = visible && !paused;

  useEffect(() => {
    const el = canvas.current;
    if (!el || reduced) return undefined;
    const gl = el.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    if (!gl) return undefined;
    let alive = true;
    let frame = 0;
    let previous = 0;
    let renderer;
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5, 480 / Math.max(1, width, height));
      el.width = Math.max(1, Math.round(width * dpr));
      el.height = Math.max(1, Math.round(height * dpr));
      if (renderer && !running.current && !document.hidden) renderer.draw(.0001);
    });
    resize.observe(el);

    const tick = now => {
      frame = 0;
      if (!running.current || document.hidden) return;
      if (!previous || now - previous >= 30) {
        renderer.draw(previous ? Math.min((now - previous) / 1000, .05) : 1 / 30);
        previous = now;
      }
      frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (alive && renderer && running.current && !document.hidden) {
        if (!frame) frame = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(frame);
        frame = 0;
        previous = 0;
      }
    };
    wakeRef.current = wake;
    document.addEventListener('visibilitychange', wake);
    const lost = event => {
      event.preventDefault();
      alive = false;
      cancelAnimationFrame(frame);
      setLive(false);
    };
    el.addEventListener('webglcontextlost', lost);
    Promise.all(textureUrls.map(loadImage)).then(images => {
      if (!alive) return;
      renderer = startRenderer(gl, el, images, controls, () => setLive(true));
      wake();
    }).catch(() => { if (alive) setLive(false); });

    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      resize.disconnect();
      wakeRef.current = null;
      document.removeEventListener('visibilitychange', wake);
      el.removeEventListener('webglcontextlost', lost);
      renderer?.release();
      setLive(false);
    };
  }, [reduced]);

  useEffect(() => { wakeRef.current?.(); }, [visible, paused]);

  const locate = event => {
    const rect = box.current.getBoundingClientRect();
    controls.current.x = (event.clientX - rect.left) / rect.width;
    controls.current.y = 1 - (event.clientY - rect.top) / rect.height;
    controls.current.inside = true;
  };
  const leave = () => { controls.current.inside = false; };
  const pulse = event => {
    locate(event);
    controls.current.pulseX = controls.current.x;
    controls.current.pulseY = controls.current.y;
    controls.current.pulseAge = 0;
  };
  return <div ref={box} className="anatomy-ferro" data-anatomy-render={live && !reduced ? 'webgl' : 'static'} data-anatomy-still={still || undefined}
    onPointerMove={locate} onPointerLeave={leave} onPointerDown={pulse}
    onPointerUp={event => { if (event.pointerType !== 'mouse') leave(); }} onPointerCancel={leave}>
    <img src={artUrl} alt="" draggable={false}/>
    {!reduced && <canvas ref={canvas} aria-hidden="true"/>}
    {live && !reduced && <button type="button" className="anatomy-ferro-toggle" aria-label={t(paused ? 'Resume anatomy animation' : 'Pause anatomy animation')}
      onPointerDown={event => event.stopPropagation()} onClick={() => setPaused(value => !value)}>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        {paused ? <path d="M5 3 13 8 5 13Z" fill="currentColor"/> : <path d="M6 4v8m4-8v8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>}
      </svg>
    </button>}
  </div>;
}
