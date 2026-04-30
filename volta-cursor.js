/* Custom cursor for the Volta page (mirrors index.html cursor) */
const _cursor = document.getElementById('cursor');
const _dot = document.getElementById('cursorDot');
let _mx = 0, _my = 0, _cx = 0, _cy = 0;

window.addEventListener('mousemove', (e) => {
  _mx = e.clientX; _my = e.clientY;
  if (_dot) _dot.style.transform = `translate(${_mx}px, ${_my}px) translate(-50%, -50%)`;
});

(function trail() {
  _cx += (_mx - _cx) * 0.12;
  _cy += (_my - _cy) * 0.12;
  if (_cursor) _cursor.style.transform = `translate(${_cx}px, ${_cy}px) translate(-50%, -50%)`;
  requestAnimationFrame(trail);
})();

document.querySelectorAll('a, button, .swatch, .finish-btn, canvas').forEach(el => {
  el.addEventListener('mouseenter', () => _cursor && _cursor.classList.add('hover'));
  el.addEventListener('mouseleave', () => _cursor && _cursor.classList.remove('hover'));
});
