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

  // r128 unterstützt 'thickness' nicht — Glas wird über opacity + transmission simuliert
  const lensMat = new THREE.MeshPhysicalMaterial({
    color: 0xeeeeee,
    metalness: 0,
    roughness: 0.05,
    transmission: 0.92,
    transparent: true,
    opacity: 0.55,
    reflectivity: 0.4,
    side: THREE.DoubleSide
  });

  /* === Eye-shape: panto/round frame, slightly wider than tall === */
  // Returns an array of THREE.Vector2 forming a closed eye-contour
  function makeEyeContour(steps = 96, w = 0.48, h = 0.36, topFlatten = 0.85, bottomCurl = 1.05) {
    const pts = [];
    for (let i = 0; i < steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const cx = Math.cos(t);
      const sy = Math.sin(t);
      // top half slightly flatter (panto), bottom half slightly fuller
      const yScale = sy >= 0 ? topFlatten : bottomCurl;
      // taper outer edge slightly to suggest panto
      const xScale = 1 + (cx > 0 ? 0.04 : -0.02);
      pts.push(new THREE.Vector2(cx * w * xScale, sy * h * yScale));
    }
    return pts;
  }

  // Build a tubular frame ring by sweeping a small rounded-rect cross-section along the eye contour
  function makeFrameRing() {
    const contour = makeEyeContour(96);
    const v3 = contour.map(p => new THREE.Vector3(p.x, p.y, 0));
    const path = new THREE.CatmullRomCurve3(v3, true, 'catmullrom', 0.5);
    // Cross-section: thin oval (taller front-to-back) for acetate look
    const tube = new THREE.TubeGeometry(path, 220, 0.022, 14, true);
    // Slightly squash the cross-section into a flatter oval (Y axis = thickness)
    const pos = tube.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      pos.setZ(i, z * 1.7); // thicker front-to-back than top-to-bottom
    }
    pos.needsUpdate = true;
    tube.computeVertexNormals();
    return tube;
  }

  const frameRingGeo = makeFrameRing();
  const leftFrame = new THREE.Mesh(frameRingGeo, frameMat);
  leftFrame.position.x = -0.55;
  group.add(leftFrame);
  const rightFrame = new THREE.Mesh(frameRingGeo, frameMat);
  rightFrame.position.x = 0.55;
  group.add(rightFrame);

  // Inner rim accent — second, thinner ring slightly inset for depth
  const rimAccentMat = new THREE.MeshPhysicalMaterial({
    color: 0x0a0a0a, metalness: 0.1, roughness: 0.7
  });
  function makeRimAccent() {
    const contour = makeEyeContour(96, 0.46, 0.345, 0.85, 1.05);
    const v3 = contour.map(p => new THREE.Vector3(p.x, p.y, 0));
    const path = new THREE.CatmullRomCurve3(v3, true, 'catmullrom', 0.5);
    return new THREE.TubeGeometry(path, 200, 0.005, 8, true);
  }
  const lAcc = new THREE.Mesh(makeRimAccent(), rimAccentMat);
  lAcc.position.set(-0.55, 0, 0.018); group.add(lAcc);
  const rAcc = new THREE.Mesh(makeRimAccent(), rimAccentMat);
  rAcc.position.set(0.55, 0, 0.018); group.add(rAcc);

  /* === Lenses — match eye-contour shape === */
  function makeLensGeo() {
    const contour = makeEyeContour(80, 0.455, 0.34, 0.85, 1.05);
    const lensShape = new THREE.Shape(contour);
    const g = new THREE.ShapeGeometry(lensShape, 48);
    g.center();
    return g;
  }
  const leftLensMat = lensMat.clone();
  const rightLensMat = lensMat.clone();
  const leftLens = new THREE.Mesh(makeLensGeo(), leftLensMat);
  leftLens.position.set(-0.55, 0, 0.005);
  group.add(leftLens);
  const rightLens = new THREE.Mesh(makeLensGeo(), rightLensMat);
  rightLens.position.set(0.55, 0, 0.005);
  group.add(rightLens);

  /* === Bridge: keyhole — top arch + small drop in the middle === */
  function makeBridge() {
    const pts = [];
    const steps = 40;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = THREE.MathUtils.lerp(-0.18, 0.18, t);
      // arch up at the ends, dip slightly in the middle for a keyhole feel
      const arch = Math.sin(t * Math.PI) * 0.05;        // overall arch
      const dip = Math.cos(t * Math.PI * 2) * 0.012;    // tiny center dip
      pts.push(new THREE.Vector3(x, 0.20 + arch - dip, 0));
    }
    const path = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(path, 60, 0.024, 12, false);
  }
  const bridge = new THREE.Mesh(makeBridge(), frameMat);
  group.add(bridge);

  /* === Nose pads — angled flat ovals === */
  const padGeo = new THREE.SphereGeometry(0.045, 18, 12);
  const padMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff4e0, metalness: 0, roughness: 0.4,
    transmission: 0.3, opacity: 0.9, transparent: true
  });
  const lpad = new THREE.Mesh(padGeo, padMat);
  lpad.position.set(-0.18, 0.0, 0.04);
  lpad.scale.set(0.5, 1.1, 0.35);
  lpad.rotation.z = -0.25;
  group.add(lpad);
  const rpad = lpad.clone();
  rpad.position.x = 0.18;
  rpad.rotation.z = 0.25;
  group.add(rpad);

  /* === Temples (Bügel) — long, slight downward curve, ear-hook at end === */
  function makeTemple(side = -1) {
    const s = side;
    // Anchor at hinge (just outside frame), sweep back to ear, then drop and curl in
    const ctrl = [
      new THREE.Vector3(s * 1.05, 0.04, 0.02),   // hinge attach
      new THREE.Vector3(s * 1.08, 0.04, -0.05),  // hinge exit
      new THREE.Vector3(s * 1.18, 0.03, -0.50),  // arm front
      new THREE.Vector3(s * 1.20, 0.0, -1.10),   // arm middle
      new THREE.Vector3(s * 1.12, -0.08, -1.55), // ear bend start
      new THREE.Vector3(s * 1.00, -0.20, -1.78), // ear bend
      new THREE.Vector3(s * 0.92, -0.30, -1.85)  // ear hook end
    ];
    const path = new THREE.CatmullRomCurve3(ctrl, false, 'catmullrom', 0.4);
    const geo = new THREE.TubeGeometry(path, 80, 0.024, 12, false);
    // Subtle taper toward the tip — scale Z (thickness) by progress
    const pos = geo.attributes.position;
    const segs = 80;
    for (let i = 0; i < pos.count; i++) {
      const ringIndex = Math.floor(i / 13); // 12 radial+1
      const t = Math.min(1, ringIndex / segs);
      const taper = 1 - t * 0.35;
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      // Find ring center on path
      const center = path.getPoint(t);
      pos.setXYZ(
        i,
        center.x + (x - center.x) * taper,
        center.y + (y - center.y) * taper,
        center.z + (z - center.z) * taper
      );
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, frameMat);
  }
  const leftTemple = makeTemple(-1);
  const rightTemple = makeTemple(1);
  group.add(leftTemple, rightTemple);

  // Ear-tip caps (small soft acetate ends)
  const tipGeo = new THREE.SphereGeometry(0.026, 16, 12);
  const tipL = new THREE.Mesh(tipGeo, frameMat);
  tipL.position.set(-0.92, -0.30, -1.85);
  group.add(tipL);
  const tipR = tipL.clone();
  tipR.position.x = 0.92;
  group.add(tipR);

  /* === Hinges — visible barrel hinge at frame-temple junction === */
  const hingeMat = new THREE.MeshStandardMaterial({ color: 0xc4c4cc, metalness: 0.95, roughness: 0.18 });
  function makeHinge(side) {
    const h = new THREE.Group();
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.10, 18),
      hingeMat
    );
    barrel.rotation.x = Math.PI / 2;
    h.add(barrel);
    // tiny screw dot
    const screw = new THREE.Mesh(
      new THREE.CircleGeometry(0.012, 16),
      new THREE.MeshStandardMaterial({ color: 0x222227, metalness: 0.7, roughness: 0.4 })
    );
    screw.position.z = 0.051;
    h.add(screw);
    h.position.set(side * 1.04, 0.05, 0.01);
    return h;
  }
  group.add(makeHinge(-1), makeHinge(1));

  /* === Brand logo — small etched dot on left temple === */
  const logoGeo = new THREE.CircleGeometry(0.022, 24);
  const logoMat = new THREE.MeshStandardMaterial({
    color: 0xd8ff3c, emissive: 0x404f10, emissiveIntensity: 0.5,
    metalness: 0.3, roughness: 0.4
  });
  const logo = new THREE.Mesh(logoGeo, logoMat);
  logo.position.set(-1.20, 0.06, -0.45);
  logo.rotation.y = -Math.PI / 2;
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
