const center = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Native page scrolling until touch interaction is enabled via CSS. */
export function mapPointers(canvas, options) {
  const active = new Map();
  let first, last, moved, multiple;
  const point = event => {
    const rect = canvas.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  };

  canvas.addEventListener('pointerdown', event => {
    if (!options.enabled?.() || (event.pointerType === 'mouse' && event.button !== 0)) return;
    const position = point(event);
    canvas.setPointerCapture(event.pointerId);
    if (event.pointerType === 'mouse') canvas.focus({ preventScroll: true });
    active.set(event.pointerId, position);
    if (active.size === 1) {
      first = last = position;
      moved = multiple = false;
      options.start?.(position, event);
    } else if (!multiple) {
      multiple = true;
      options.cancel?.();
      options.moveStart?.();
    }
  });

  canvas.addEventListener('pointermove', event => {
    if (!options.enabled?.()) return;
    const position = point(event);
    if (!active.has(event.pointerId)) {
      if (event.pointerType !== 'touch') options.hover?.(position, event);
      return;
    }
    const pair = [...active.values()].slice(0, 2);
    active.set(event.pointerId, position);
    if (active.size >= 2) {
      const next = [...active.values()].slice(0, 2);
      if (distance(...pair) > 3 && distance(...next) > 3) {
        options.pinch?.(distance(...next) / distance(...pair), center(...pair), center(...next));
      }
      return;
    }
    if (multiple) return;
    if (!moved && distance(first, position) > (event.pointerType === 'touch' ? 7 : 4)) {
      moved = true;
      options.moveStart?.();
    }
    if (moved) {
      options.drag?.(position, [position[0] - last[0], position[1] - last[1]], event);
      last = position;
    }
  });

  function end(event, cancelled) {
    if (!active.delete(event.pointerId)) return;
    if (!multiple && !cancelled) options.end?.(point(event), moved, event);
    if (cancelled) options.cancel?.();
    if (!active.size) options.moveEnd?.();
  }

  canvas.addEventListener('pointerup', event => end(event, false));
  canvas.addEventListener('pointercancel', event => end(event, true));
  canvas.addEventListener('lostpointercapture', event => end(event, true));
  canvas.addEventListener('pointerleave', () => {
    if (!active.size) options.leave?.();
  });
}
