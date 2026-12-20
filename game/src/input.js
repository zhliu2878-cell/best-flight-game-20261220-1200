// Keyboard and mouse-drag controls. One-off actions are queued as
// events so the main loop can react exactly once per key press.

export class Controls {
  constructor(canvas) {
    this.keys = new Set();
    this.events = [];
    this.drag = null;
    window.addEventListener("keydown", (event) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.events.push(event.code);
      this.keys.add(event.code);
    });
    window.addEventListener("keyup", (event) => this.keys.delete(event.code));
    window.addEventListener("blur", () => this.keys.clear());
    canvas.addEventListener("pointerdown", (event) => {
      this.drag = { x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener("pointermove", (event) => {
      if (this.drag) this.drag.now = { x: event.clientX, y: event.clientY };
    });
    const endDrag = () => { this.drag = null; };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);
  }

  takeEvents() {
    const taken = this.events;
    this.events = [];
    return taken;
  }

  axes() {
    const held = (code) => this.keys.has(code);
    let bank = (held("ArrowRight") || held("KeyD") ? 1 : 0)
      - (held("ArrowLeft") || held("KeyA") ? 1 : 0);
    let pitch = (held("ArrowUp") ? 1 : 0) - (held("ArrowDown") ? 1 : 0);
    if (this.drag?.now) {
      bank += clampAxis((this.drag.now.x - this.drag.x) / 130);
      pitch += clampAxis((this.drag.y - this.drag.now.y) / 130);
    }
    return {
      bank: clampAxis(bank),
      pitch: clampAxis(pitch),
      rudder: (held("KeyE") ? 1 : 0) - (held("KeyQ") ? 1 : 0),
      throttle: (held("KeyW") || held("ShiftLeft") ? 1 : 0)
        - (held("KeyS") || held("ControlLeft") ? 1 : 0),
    };
  }
}

function clampAxis(value) {
  return Math.min(1, Math.max(-1, value));
}
