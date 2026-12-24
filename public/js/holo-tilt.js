// Magnetic 3D Holographic Foil & Depth Tilt Controller (Apple Card / Collectible Toy Foil feel)
export function attachHoloTilt(el, options = {}) {
  if (!el) return () => {};
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return () => {};

  const maxTilt = options.maxTilt ?? 12;
  const scale = options.scale ?? 1.02;

  let rafId = null;
  let targetRx = 0, targetRy = 0, targetGx = 50, targetGy = 50;
  let curRx = 0, curRy = 0, curGx = 50, curGy = 50;
  let hovering = false;

  function render() {
    curRx += (targetRx - curRx) * 0.14;
    curRy += (targetRy - curRy) * 0.14;
    curGx += (targetGx - curGx) * 0.16;
    curGy += (targetGy - curGy) * 0.16;

    const s = hovering ? scale : 1;
    el.style.transform = `perspective(1000px) rotateX(${curRx.toFixed(2)}deg) rotateY(${curRy.toFixed(2)}deg) scale3d(${s}, ${s}, 1)`;
    el.style.setProperty('--mx', `${curGx.toFixed(1)}%`);
    el.style.setProperty('--my', `${curGy.toFixed(1)}%`);
    el.style.setProperty('--holo-opacity', hovering ? '1' : '0.28');

    const settled =
      !hovering &&
      Math.abs(curRx) < 0.05 &&
      Math.abs(curRy) < 0.05;

    if (!settled) {
      rafId = requestAnimationFrame(render);
    } else {
      el.style.transform = '';
      rafId = null;
    }
  }

  function startLoop() {
    if (!rafId) rafId = requestAnimationFrame(render);
  }

  const onMove = (e) => {
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    targetRy = (px - 0.5) * maxTilt * 2;
    targetRx = -(py - 0.5) * maxTilt * 2;
    targetGx = px * 100;
    targetGy = py * 100;
    hovering = true;
    startLoop();
  };

  const onLeave = () => {
    hovering = false;
    targetRx = 0;
    targetRy = 0;
    targetGx = 50;
    targetGy = 35;
    startLoop();
  };

  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerleave', onLeave);

  return () => {
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerleave', onLeave);
    if (rafId) cancelAnimationFrame(rafId);
  };
}
