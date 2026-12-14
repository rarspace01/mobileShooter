// Keyboard + gamepad input (Xbox / standard-mapping controllers via the Gamepad API).
// Touch/mouse drag steering lives in main.js.
const DEADZONE = 0.18;

export function createInput({ onConfirm, onMute }) {
  const held = new Set();
  const prevPressed = new Map();
  let lastPadActivity = 0;

  // Legacy Edge on Xbox: make the controller act as a gamepad instead of a mouse cursor.
  try { if ('gamepadInputEmulation' in navigator) navigator.gamepadInputEmulation = 'gamepad'; } catch { /* ignore */ }

  const steerKeys = { arrowleft: -1, a: -1, arrowright: 1, d: 1 };
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k in steerKeys) { held.add(k); e.preventDefault(); }
    else if (k === 'enter' || k === ' ') { if (!e.repeat) onConfirm(); e.preventDefault(); }
    else if (k === 'm' && !e.repeat) onMute();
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

        const confirm = [0, 9].some((i) => p.buttons[i] && p.buttons[i].pressed); // A / Start (Menu)
        const mute = !!(p.buttons[8] && p.buttons[8].pressed); // View / Back
        const prev = prevPressed.get(p.index) || {};
        if (confirm && !prev.confirm) { onConfirm(); lastPadActivity = performance.now(); }
        if (mute && !prev.mute) onMute();
        prevPressed.set(p.index, { confirm, mute });
      }
      return Math.max(-1, Math.min(1, axis));
    },
    get usingGamepad() { return performance.now() - lastPadActivity < 30000; },
  };
}
