/* ────────────────────────────────────────────────
   Volta Aurora — Live 3D Eyewear Configurator
   Stack: Three.js r128 + OrbitControls + GSAP
   Fully procedural model — no external assets.
   ──────────────────────────────────────────────── */

const canvas = document.getElementById('volta-canvas');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
camera.position.set(0, 0.2, 4.2);

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

function resizeRenderer() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== w || canvas.height !== h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
}
resizeRenderer();
window.addEventListener('resize', resizeRenderer);

/* ── Lighting (Studio 3-Point + Rim) ── */
scene.add(new THREE.HemisphereLight(0xeef0ff, 0x222236, 0.55));

const keyLight = new THREE.DirectionalLight(0xffffff, 1.2);
keyLight.position.set(3, 4, 5);
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xa9c5ff, 0.45);
fillLight.position.set(-4, 1, 2);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xfff0c0, 0.7);
rimLight.position.set(0, 3, -5);
scene.add(rimLight);

const accentLight = new THREE.PointLight(0xd8ff3c, 0.4, 10);
accentLight.position.set(-2, -1, 3);
scene.add(accentLight);

/* ── Procedural Glasses ── */
function buildGlasses() {
  const group = new THREE.Group();

  const frameMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a1a1a,
    metalness: 0.1,
    roughness: 0.55,
    clearcoat: 0.4,
    clearcoatRoughness: 0.3
  });

  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0xeeeeee,
    metalness: 0,
    roughness: 0.05,
    transmission: 0.92,
    thickness: 0.3,
    transparent: true,
    opacity: 0.85,
    ior: 1.5,
    side: THREE.DoubleSide
  });

  // Front frame using a rounded rectangle shape extruded — better than torus
  function makeFrameSide() {
    const shape = new THREE.Shape();
    const w = 0.55, h = 0.42, r = 0.18;
    shape.moveTo(-w + r, -h);
    shape.lineTo(w - r, -h);
    shape.quadraticCurveTo(w, -h, w, -h + r);
    shape.lineTo(w, h - r);
    shape.quadraticCurveTo(w, h, w - r, h);
    shape.lineTo(-w + r, h);
    shape.quadraticCurveTo(-w, h, -w, h - r);
    shape.lineTo(-w, -h + r);
    shape.quadraticCurveTo(-w, -h, -w + r, -h);

    const hole = new THREE.Path();
    const iw = w - 0.06, ih = h - 0.06, ir = r - 0.04;
    hole.moveTo(-iw + ir, -ih);
    hole.lineTo(iw - ir, -ih);
    hole.quadraticCurveTo(iw, -ih, iw, -ih + ir);
    hole.lineTo(iw, ih - ir);
    hole.quadraticCurveTo(iw, ih, iw - ir, ih);
    hole.lineTo(-iw + ir, ih);
    hole.quadraticCurveTo(-iw, ih, -iw, ih - ir);
    hole.lineTo(-iw, -ih + ir);
    hole.quadraticCurveTo(-iw, -ih, -iw + ir, -ih);
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 4, curveSegments: 32
    });
    geo.center();
    return geo;
  }

  const frameSideGeo = makeFrameSide();

  const leftFrame = new THREE.Mesh(frameSideGeo, frameMat);
  leftFrame.position.x = -0.62;
  group.add(leftFrame);

  const rightFrame = new THREE.Mesh(frameSideGeo, frameMat);
  rightFrame.position.x = 0.62;
  group.add(rightFrame);

  // Lenses (flat plane behind frame opening)
  function makeLensGeo() {
    const lensShape = new THREE.Shape();
    const w = 0.5, h = 0.37, r = 0.15;
    lensShape.moveTo(-w + r, -h);
    lensShape.lineTo(w - r, -h);
    lensShape.quadraticCurveTo(w, -h, w, -h + r);
    lensShape.lineTo(w, h - r);
    lensShape.quadraticCurveTo(w, h, w - r, h);
    lensShape.lineTo(-w + r, h);
    lensShape.quadraticCurveTo(-w, h, -w, h - r);
    lensShape.lineTo(-w, -h + r);
    lensShape.quadraticCurveTo(-w, -h, -w + r, -h);
    const g = new THREE.ShapeGeometry(lensShape, 32);
    g.center();
    return g;
  }

  const leftLensMat = lensMat.clone();
  const rightLensMat = lensMat.clone();
  const leftLens = new THREE.Mesh(makeLensGeo(), leftLensMat);
  leftLens.position.set(-0.62, 0, 0.001);
  group.add(leftLens);
  const rightLens = new THREE.Mesh(makeLensGeo(), rightLensMat);
  rightLens.position.set(0.62, 0, 0.001);
  group.add(rightLens);

  // Bridge — small curved bar between frames
  const bridgeGeo = new THREE.BoxGeometry(0.32, 0.06, 0.06);
  const bridge = new THREE.Mesh(bridgeGeo, frameMat);
  bridge.position.set(0, 0.18, 0);
  group.add(bridge);

  // Nose pads (tiny)
  const padGeo = new THREE.SphereGeometry(0.05, 16, 12);
  const padMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4 });
  const lpad = new THREE.Mesh(padGeo, padMat);
  lpad.position.set(-0.16, -0.05, 0.06);
  lpad.scale.set(0.6, 1, 0.4);
  group.add(lpad);
  const rpad = lpad.clone();
  rpad.position.x = 0.16;
  group.add(rpad);

  // Temples (curved tubes)
  function makeTemple(side = -1) {
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 1.17, 0.05, 0),
      new THREE.Vector3(side * 1.5, 0.04, -0.4),
      new THREE.Vector3(side * 1.65, 0.0, -1.0),
      new THREE.Vector3(side * 1.6, -0.15, -1.55)
    ]);
    const geo = new THREE.TubeGeometry(path, 40, 0.025, 12, false);
    return new THREE.Mesh(geo, frameMat);
  }
  const leftTemple = makeTemple(-1);
  const rightTemple = makeTemple(1);
  group.add(leftTemple, rightTemple);

  // Hinges (small cylinders at frame-temple junction)
  const hingeGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.08, 16);
  const hingeMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c8, metalness: 0.95, roughness: 0.2 });
  const lh = new THREE.Mesh(hingeGeo, hingeMat);
  lh.rotation.z = Math.PI / 2;
  lh.position.set(-1.18, 0.05, 0);
  group.add(lh);
  const rh = lh.clone();
  rh.position.x = 1.18;
  group.add(rh);

  // Logo dot on left temple
  const logoGeo = new THREE.CircleGeometry(0.025, 24);
  const logoMat = new THREE.MeshStandardMaterial({ color: 0xd8ff3c, emissive: 0x556a1f, metalness: 0.2, roughness: 0.4 });
  const logo = new THREE.Mesh(logoGeo, logoMat);
  logo.position.set(-1.5, 0.08, -0.42);
  logo.rotation.y = Math.PI / 2;
  group.add(logo);

  group.userData = {
    frameMat, leftLensMat, rightLensMat,
    frames: [leftFrame, rightFrame, bridge, leftTemple, rightTemple]
  };

  return group;
}

const glasses = buildGlasses();
glasses.rotation.y = -0.2;
scene.add(glasses);

/* ── Subtle floor reflection plane ── */
const floorGeo = new THREE.PlaneGeometry(20, 20);
const floorMat = new THREE.MeshStandardMaterial({ color: 0x0a0a12, roughness: 0.6, metalness: 0.2 });
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -1.2;
scene.add(floor);

/* ── Controls ── */
const controls = new THREE.OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 2.6;
controls.maxDistance = 6;
controls.minPolarAngle = Math.PI / 3;
controls.maxPolarAngle = Math.PI - Math.PI / 3;
controls.enablePan = false;
controls.target.set(0, 0, 0);

/* ── Auto-rotation (custom — overrides controls.autoRotate for smoothness) ── */
let autoRotate = true;
const rotateBtn = document.getElementById('rotateToggle');
rotateBtn.addEventListener('click', () => {
  autoRotate = !autoRotate;
  rotateBtn.setAttribute('aria-pressed', autoRotate);
});

document.getElementById('resetView').addEventListener('click', () => {
  gsap.to(camera.position, { x: 0, y: 0.2, z: 4.2, duration: 1.2, ease: 'power3.inOut',
    onUpdate: () => camera.lookAt(0, 0, 0)
  });
  gsap.to(controls.target, { x: 0, y: 0, z: 0, duration: 1.2, ease: 'power3.inOut' });
  gsap.to(glasses.rotation, { x: 0, y: -0.2, z: 0, duration: 1.2, ease: 'power3.inOut' });
});

/* ── Configurator wiring ── */
const ud = glasses.userData;

// A11y: Aria-Labels für alle Swatch- und Finish-Buttons aus data-name generieren
document.querySelectorAll('#frameSwatches .swatch').forEach(s => {
  s.setAttribute('aria-label', `Rahmenfarbe: ${s.dataset.name}`);
  s.setAttribute('title', s.dataset.name);
});
document.querySelectorAll('#lensSwatches .swatch').forEach(s => {
  s.setAttribute('aria-label', `Glas-Tönung: ${s.dataset.name}`);
  s.setAttribute('title', s.dataset.name);
});
document.querySelectorAll('#finishOptions .finish-btn, #sizeOptions .finish-btn').forEach(s => {
  s.setAttribute('aria-label', s.dataset.name);
});

// Frame color swatches
document.querySelectorAll('#frameSwatches .swatch').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#frameSwatches .swatch').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    const colorHex = parseInt(btn.dataset.color);
    const metal = parseFloat(btn.dataset.metal);
    const rough = parseFloat(btn.dataset.rough);
    gsap.to(ud.frameMat.color, { r: ((colorHex >> 16) & 255) / 255, g: ((colorHex >> 8) & 255) / 255, b: (colorHex & 255) / 255, duration: 0.5 });
    gsap.to(ud.frameMat, { metalness: metal, roughness: rough, duration: 0.5 });
    document.getElementById('currentFrame').textContent = btn.dataset.name;
  });
});

// Lens tint
document.querySelectorAll('#lensSwatches .swatch').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#lensSwatches .swatch').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    const colorHex = parseInt(btn.dataset.color);
    const opacity = parseFloat(btn.dataset.opacity);
    [ud.leftLensMat, ud.rightLensMat].forEach(m => {
      gsap.to(m.color, { r: ((colorHex >> 16) & 255) / 255, g: ((colorHex >> 8) & 255) / 255, b: (colorHex & 255) / 255, duration: 0.5 });
      gsap.to(m, { opacity: 0.4 + opacity * 0.5, transmission: 0.95 - opacity * 0.6, duration: 0.5 });
    });
    document.getElementById('currentLens').textContent = btn.dataset.name;
  });
});

// Finish (matt / glanz / titan)
document.querySelectorAll('#finishOptions .finish-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#finishOptions .finish-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    gsap.to(ud.frameMat, {
      metalness: parseFloat(btn.dataset.metal),
      roughness: parseFloat(btn.dataset.rough),
      duration: 0.6
    });
    document.getElementById('currentFinish').textContent = btn.dataset.name;
  });
});

// Size
document.querySelectorAll('#sizeOptions .finish-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#sizeOptions .finish-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const s = parseFloat(btn.dataset.scale);
    gsap.to(glasses.scale, { x: s, y: s, z: s, duration: 0.6, ease: 'power3.out' });
    document.getElementById('currentSize').textContent = btn.dataset.name;
  });
});

// Add to cart feedback
document.getElementById('addToCart').addEventListener('click', (e) => {
  const btn = e.currentTarget;
  const original = btn.textContent;
  btn.textContent = '✓ Hinzugefügt';
  btn.style.background = '#5af07a';
  // little camera kick for celebration
  gsap.fromTo(camera.position, { z: 4.2 }, { z: 3.6, duration: 0.3, yoyo: true, repeat: 1 });
  setTimeout(() => { btn.textContent = original; btn.style.background = ''; }, 1800);
});

/* ── Animate ── */
const clock = new THREE.Clock();
function animate() {
  const dt = clock.getDelta();
  if (autoRotate && !controls.dragging) {
    glasses.rotation.y += dt * 0.35;
  }
  controls.update();
  resizeRenderer();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

// Suppress auto-rotate while user is dragging
canvas.addEventListener('pointerdown', () => { controls.dragging = true; });
window.addEventListener('pointerup', () => { controls.dragging = false; });

animate();

/* ── Entry animation ── */
gsap.from(glasses.position, { y: 1.5, duration: 1.4, ease: 'power3.out' });
gsap.from(glasses.rotation, { x: 0.6, duration: 1.4, ease: 'power3.out' });
gsap.from('.volta-config > *', {
  y: 30, opacity: 0, duration: 0.8, stagger: 0.06, ease: 'power3.out', delay: 0.2
});
gsap.from('.stage-badge, .stage-help, .stage-controls', {
  opacity: 0, y: 10, duration: 0.8, stagger: 0.08, delay: 0.6
});
