/* ───────── 1. Custom Cursor ───────── */
const cursor = document.getElementById('cursor');
const dot = document.getElementById('cursorDot');
let mx = 0, my = 0, cx = 0, cy = 0;

window.addEventListener('mousemove', (e) => {
  mx = e.clientX; my = e.clientY;
  dot.style.transform = `translate(${mx}px, ${my}px) translate(-50%, -50%)`;
});

(function trail() {
  cx += (mx - cx) * 0.12;
  cy += (my - cy) * 0.12;
  cursor.style.transform = `translate(${cx}px, ${cy}px) translate(-50%, -50%)`;
  requestAnimationFrame(trail);
})();

document.querySelectorAll('a, button, .case-image').forEach(el => {
  el.addEventListener('mouseenter', () => cursor.classList.add('hover'));
  el.addEventListener('mouseleave', () => cursor.classList.remove('hover'));
});

/* ───────── 2. Three.js Hero Scene ───────── */
const canvas = document.getElementById('three-canvas');
const scene = new THREE.Scene();

// Stabile Viewport-Maße: ignorieren mobile Adressleisten-Toggles beim Scrollen
const stableW = () => window.innerWidth;
const stableH = () => Math.max(
  document.documentElement.clientHeight,
  window.visualViewport ? window.visualViewport.height : 0,
  window.innerHeight
);
let viewW = stableW(), viewH = stableH();

const camera = new THREE.PerspectiveCamera(60, viewW / viewH, 0.1, 100);
camera.position.z = 6;

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setSize(viewW, viewH, false);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

// Wireframe icosahedron — abstract central object
const geo = new THREE.IcosahedronGeometry(1.8, 1);
const mat = new THREE.MeshBasicMaterial({
  color: 0xd8ff3c,
  wireframe: true,
  transparent: true,
  opacity: 0.55
});
const mesh = new THREE.Mesh(geo, mat);

// Responsive Offset — Kugel nach rechts verschieben, abhängig von Viewport
function computeHeroOffsetX() {
  const w = window.innerWidth;
  if (w <= 900) return 0;
  if (w <= 1280) return 4.2;
  if (w <= 1600) return 4.8;
  return 5.4;
}
let heroOffsetX = computeHeroOffsetX();
mesh.position.x = heroOffsetX;
scene.add(mesh);

// Inner solid for depth
const innerGeo = new THREE.IcosahedronGeometry(1.2, 0);
const innerMat = new THREE.MeshBasicMaterial({ color: 0x11111c });
const innerMesh = new THREE.Mesh(innerGeo, innerMat);
innerMesh.position.x = heroOffsetX;
scene.add(innerMesh);

// Particles
const pCount = 400;
const pGeo = new THREE.BufferGeometry();
const pos = new Float32Array(pCount * 3);
for (let i = 0; i < pCount * 3; i++) pos[i] = (Math.random() - 0.5) * 18;
pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
const pMat = new THREE.PointsMaterial({ color: 0xf4f1ea, size: 0.025, transparent: true, opacity: 0.6 });
const points = new THREE.Points(pGeo, pMat);
scene.add(points);

let pointerX = 0, pointerY = 0;
window.addEventListener('mousemove', (e) => {
  pointerX = (e.clientX / viewW - 0.5) * 2;
  pointerY = (e.clientY / viewH - 0.5) * 2;
});

// Resize: ignoriert kleine Höhensprünge (Mobile-Adressleiste); reagiert nur
// auf echte Layout-Wechsel (Width-Change oder Höhe > 140px). Wird per rAF
// debounced, damit der Render-Loop ungestört weiterläuft.
let resizePending = false;
function applyResize() {
  resizePending = false;
  const newW = stableW();
  const newH = stableH();
  const dw = Math.abs(newW - viewW);
  const dh = Math.abs(newH - viewH);
  if (dw < 1 && dh < 140) return; // mobile URL-bar collapse: ignorieren
  viewW = newW;
  viewH = newH;
  camera.aspect = viewW / viewH;
  camera.updateProjectionMatrix();
  renderer.setSize(viewW, viewH, false);
  heroOffsetX = computeHeroOffsetX(); // wird im Loop sanft nachgezogen
}
function onResize() {
  if (resizePending) return;
  resizePending = true;
  requestAnimationFrame(applyResize);
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', onResize);

// Smoothed mesh position — folgt heroOffsetX gedämpft, kein Snap
let smoothOffsetX = heroOffsetX;
const camLerp = { x: 0, y: 0 };

(function animate() {
  // Konstante Mikro-Rotation
  mesh.rotation.x += 0.0028;
  mesh.rotation.y += 0.0042;
  innerMesh.rotation.x -= 0.0015;
  innerMesh.rotation.y -= 0.0025;
  points.rotation.y += 0.0006;

  // Offset-Lerp: bei Layout-Wechsel gleitet die Kugel sanft an die neue Position
  smoothOffsetX += (heroOffsetX - smoothOffsetX) * 0.06;
  mesh.position.x = smoothOffsetX;
  innerMesh.position.x = smoothOffsetX;

  // Pointer-Parallax: doppelt gedämpft für absolut weiche Bewegung
  const targetX = smoothOffsetX + pointerX * 0.6;
  const targetY = -pointerY * 0.4;
  camLerp.x += (targetX - camLerp.x) * 0.05;
  camLerp.y += (targetY - camLerp.y) * 0.05;
  camera.position.x += (camLerp.x - camera.position.x) * 0.12;
  camera.position.y += (camLerp.y - camera.position.y) * 0.12;
  camera.lookAt(smoothOffsetX, 0, 0);

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
})();

/* ───────── 3. GSAP Hero Entrance ───────── */
gsap.registerPlugin(ScrollTrigger);

const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
tl.from('.nav', { y: -40, opacity: 0, duration: 0.8 })
  .from('.hero .kicker', { y: 30, opacity: 0, duration: 0.8 }, '-=0.4')
  .from('.hero-title .line span', { y: '110%', duration: 1.1, stagger: 0.12 }, '-=0.3')
  .from('.lede', { y: 30, opacity: 0, duration: 0.8 }, '-=0.5')
  .from('.hero-actions .btn', { y: 30, opacity: 0, duration: 0.6, stagger: 0.1 }, '-=0.4')
  .from('.hero-meta > div', { y: 30, opacity: 0, duration: 0.6, stagger: 0.08 }, '-=0.4');

/* ───────── 4. Scroll Reveals ───────── */
document.querySelectorAll('[data-reveal]').forEach(el => {
  ScrollTrigger.create({
    trigger: el,
    start: 'top 85%',
    onEnter: () => el.classList.add('in')
  });
});

/* ───────── 5. Section title splits ───────── */
gsap.utils.toArray('.section-title, .contact-title').forEach(title => {
  gsap.from(title, {
    scrollTrigger: { trigger: title, start: 'top 80%' },
    y: 80, opacity: 0, duration: 1.1, ease: 'power3.out'
  });
});

/* ───────── 6. Case image parallax ───────── */
gsap.utils.toArray('.case-image img').forEach(img => {
  gsap.fromTo(img,
    { yPercent: -8 },
    {
      yPercent: 8,
      ease: 'none',
      scrollTrigger: {
        trigger: img,
        start: 'top bottom',
        end: 'bottom top',
        scrub: true
      }
    }
  );
});

/* ───────── 7. Numbers reveal (fade-up, no count-up for text) ───────── */
gsap.utils.toArray('.numbers > div').forEach((box, i) => {
  gsap.from(box, {
    scrollTrigger: { trigger: box, start: 'top 90%' },
    y: 40, opacity: 0, duration: 0.9, delay: i * 0.1, ease: 'power3.out'
  });
});
