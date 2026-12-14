// Keyboard + gamepad input (Xbox / standard-mapping controllers via the Gamepad API).
// Touch/mouse drag steering lives in main.js.
const DEADZONE = 0.18;

export function createInput({ onConfirm, onMute, onPause, onNav }) {
  const held = new Set();
  const prevPressed = new Map();
  let lastPadActivity = -Infinity;

  // Legacy Edge on Xbox: make the controller act as a gamepad instead of a mouse cursor.
  try { if ('gamepadInputEmulation' in navigator) navigator.gamepadInputEmulation = 'gamepad'; } catch { /* ignore */ }

  const steerKeys = { arrowleft: -1, a: -1, arrowright: 1, d: 1 };
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k in steerKeys) { held.add(k); e.preventDefault(); }
    else if (k === 'enter' || k === ' ') { if (!e.repeat) onConfirm(); e.preventDefault(); }
    else if (k === 'm' && !e.repeat) onMute();
    else if ((k === 'escape' || k === 'p') && !e.repeat) { onPause(); e.preventDefault(); }
    else if (k === 'arrowup' || k === 'w') { onNav(-1); e.preventDefault(); }
    else if (k === 'arrowdown' || k === 's') { onNav(1); e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => held.clear());

  return {
    /** Call once per frame. Returns steering in [-1, 1] and fires button callbacks. */
    poll() {
      let axis = 0;
      for (const k of held) axis += steerKeys[k] || 0;

      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const p of pads) {
        if (!p || !p.connected) continue;
        let x = p.axes[0] || 0;
        if (Math.abs(x) < DEADZONE) x = 0;
        else x = Math.sign(x) * (Math.abs(x) - DEADZONE) / (1 - DEADZONE);
        if (p.buttons[14] && p.buttons[14].pressed) x = -1; // d-pad left
        if (p.buttons[15] && p.buttons[15].pressed) x = 1; // d-pad right
        if (x) { axis = x; lastPadActivity = performance.now(); }

        const btn = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
        const confirm = btn(0); // A
        const pause = btn(9); // Start (Menu): pause / resume, or confirm on the other screens
        const back = btn(1); // B: resume when paused
        const mute = btn(8); // View / Back
        const up = btn(12) || (p.axes[1] || 0) < -0.6, down = btn(13) || (p.axes[1] || 0) > 0.6;
        const prev = prevPressed.get(p.index) || {};
        if (confirm && !prev.confirm) { onConfirm(); lastPadActivity = performance.now(); }
        if (pause && !prev.pause) { onPause(true); lastPadActivity = performance.now(); }
        if (back && !prev.back) onPause(false, true);
        if (mute && !prev.mute) onMute();
        if (up && !prev.up) onNav(-1);
        if (down && !prev.down) onNav(1);
        prevPressed.set(p.index, { confirm, pause, back, mute, up, down });
      }
      return Math.max(-1, Math.min(1, axis));
    },
    get usingGamepad() { return performance.now() - lastPadActivity < 30000; },
  };
}
