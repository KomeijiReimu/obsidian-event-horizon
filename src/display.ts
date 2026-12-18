import { animate } from './render';

// Sandboxed screen-only page. Closing any one window dismisses the group.
const { scene, fps, phase } = JSON.parse(decodeURIComponent(location.hash.slice(1)));
const closeDisplay = () => window.close();
const animation = animate(document.querySelector('canvas')!, scene, fps, undefined, phase, closeDisplay);
document.title = 'Event Horizon Screensaver';
window.addEventListener('pagehide', animation.stop, { once: true });
for (const event of ['keydown', 'pointerdown', 'wheel', 'touchstart']) {
  window.addEventListener(event, closeDisplay, { once: true });
}
function move(event: PointerEvent) {
  if (!event.movementX && !event.movementY) return;
  window.removeEventListener('pointermove', move);
  animation.collapse();
  window.setTimeout(closeDisplay, scene.collapse * 1000);
}
window.addEventListener('pointermove', move);
