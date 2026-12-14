import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export async function mount(canvas, url, reduce, signal) {
  const data = await fetch(url, { signal });
  if (!data.ok) throw Error('Model unavailable');
  const { scene: m } = await new GLTFLoader().parseAsync(
    await data.arrayBuffer(),
    '',
  );
  if (signal.aborted) return;
  const r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true }),
    s = new T.Scene(),
    c = new T.PerspectiveCamera(32, 1, 0.01, 100);

  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  const key = new T.DirectionalLight(0xfffafa, 2.2),
    rim = new T.DirectionalLight(0x6ae5ff, 3);
  key.position.set(3, 4, 5);
  rim.position.set(-3, 1, -2);
  s.add(key, rim, new T.HemisphereLight(0xffffff, 0x7e9dc0, 1.7));
  const root = new T.Group(),
    pointer = new T.Vector2(5, 5),
    ray = new T.Raycaster();
  s.add(root);

  let dirty = true,
    pick = true,
    hit,
    frame,
    start;
  function size() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    r.setSize(w, h, false);
    c.aspect = w / h;
    c.position.z = Math.max(1.85, 1.77 / c.aspect);
    c.updateProjectionMatrix();
    wake();
  }
  function move(e) {
    const b = canvas.getBoundingClientRect();
    pointer.set(
      ((e.clientX - b.left) / b.width) * 2 - 1,
      1 - ((e.clientY - b.top) / b.height) * 2,
    );
    wake();
  }
  function leave() {
    pointer.set(5, 5);
    wake();
  }
  function wake() {
    pick = dirty = true;
    if (!frame && !signal.aborted) frame = requestAnimationFrame(draw);
  }
  const observer = new ResizeObserver(size);
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      m.traverse((a) => {
        if (a.isMesh) {
          a.geometry.dispose();
          a.material.dispose();
        }
      });
      r.dispose();
    },
    { once: true },
  );
  const spot = new T.PointLight(0x00dcff, 0, 0.55);
  s.add(spot);
  const box = new T.Box3().setFromObject(m),
    center = box.getCenter(new T.Vector3()),
    h = box.max.y - box.min.y;
  if (!(h > 0)) throw Error('Empty model');
  const pivot = new T.Group();
  pivot.add(m);
  pivot.scale.setScalar(2 / h);
  pivot.position.copy(center).multiplyScalar(-2 / h);
  pivot.position.y -= 0.56;
  const clock = { value: 0 },
    focus = { value: new T.Vector3(5, 5, 5) },
    strength = { value: 0 };
  m.traverse((a) => {
    if (a.isMesh) {
      a.geometry.computeVertexNormals();
      a.material.dispose();
      a.material = new T.MeshStandardMaterial({
        color: 0x92b5cf,
        roughness: 0.42,
        metalness: 0.23,
        transparent: true,
      });
      a.material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, {
          uClock: clock,
          uFocus: focus,
          uStrength: strength,
        });
        shader.vertexShader =
          'varying vec3 worldP;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nworldP=(modelMatrix*vec4(position,1.)).xyz;',
          );
        shader.fragmentShader =
          'varying vec3 worldP; uniform float uClock,uStrength; uniform vec3 uFocus;\n' +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
float y=worldP.y;
float scan=abs(y-(.54-.96*smoothstep(.48,2.65,uClock)));
float d=distance(worldP,uFocus);
float ripple=mod(uClock,1.6)/1.6;
float halo=exp(-21.*d);
float pulse=exp(-abs(d-.125*ripple)*390.)*(1.-ripple);
vec2 grid=fract(worldP.xy*100.)-.5;
float dots=1.-smoothstep(.09,.23,length(grid));
float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
outgoingLight+=vec3(.035,.68,1.)*(.36*edge + .41*exp(-38.*scan)+.93*exp(-650.*scan)+dots*.55*exp(-22.*scan));
outgoingLight+=vec3(.08,.85,1.)*uStrength*(.68*halo+.85*pulse+dots*.45*exp(-13.*d));
diffuseColor.a*=smoothstep(-.39,-.18,y);
#include <opaque_fragment>
`,
          );
      };
    }
  });
  root.add(pivot);

  for (const type of ['pointermove', 'pointerdown'])
    canvas.addEventListener(type, move, { signal });
  for (const type of ['pointerleave', 'pointercancel'])
    canvas.addEventListener(type, leave, { signal });
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (e.pointerType !== 'mouse') leave();
    },
    { signal },
  );
  observer.observe(canvas);
  canvas.style.opacity = '1';
  canvas.parentElement.style.backgroundImage = 'none';
  size();
  function draw(now) {
    frame = 0;
    start ??= now;
    clock.value = reduce ? 3.199 : (now - start) / 1000;
    const t = reduce ? 1 : Math.min(1, (now - start) / 1350);
    root.rotation.y = (Math.PI / 4) * t * t * (3 - 2 * t);
    root.updateMatrixWorld();
    c.updateMatrixWorld();
    if (pick) {
      ray.setFromCamera(pointer, c);
      hit = pointer.x > 1 ? null : ray.intersectObject(root)[0];
      pick = t < 1;
      if (hit) focus.value.copy(hit.point);
    }
    if (hit)
      spot.position.copy(hit.point).addScaledVector(ray.ray.direction, -0.18);
    const goal = hit ? 0.085 : 0;
    if (reduce) spot.intensity = goal;
    spot.intensity += (goal - spot.intensity) * 0.25;
    if (Math.abs(goal - spot.intensity) <= 0.001) spot.intensity = goal;
    strength.value = spot.intensity / 0.085;
    r.render(s, c);
    const phase = t < 1 ? 'turning' : clock.value < 2.8 ? 'scanning' : 'still';
    if (canvas.dataset.phase !== phase) canvas.dataset.phase = phase;
    dirty =
      (!reduce && (clock.value < 2.8 || !!hit)) ||
      Math.abs(goal - spot.intensity) > 0.001;
    if (dirty) frame = requestAnimationFrame(draw);
  }
}
