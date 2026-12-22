import { clamp } from './math.js';

const BLOCKED_KEYS = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyV',
  'KeyR', 'KeyG', 'KeyX', 'KeyT', 'KeyC', 'KeyH', 'KeyM', 'KeyZ', 'KeyB', 'KeyI',
  'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight',
  'Digit0', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7',
  'ShiftLeft', 'ShiftRight',
]);

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.enabled = false;
    this.mouseFlight = true;
    this.mouseSensitivity = 1;
    this.aimSensitivity = 1;
    this.aiming = false;
    this.invertY = false;
    this.invertPitchKeys = true;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseButtons = new Set();
    this.mousePressed = new Set();
    this.mouseLocked = false;
    this.mouseStickX = 0;
    this.mouseStickY = 0;
    this.lookX = 0;
    this.lookY = 0;
    this.wheel = 0;
    this._lastLockLoss = 0;

    window.addEventListener('keydown', (e) => {
      if (this.enabled && BLOCKED_KEYS.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressed.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => this.clearHeld());

    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button === 1) e.preventDefault();
      this.mouseButtons.add(e.button);
      this.mousePressed.add(e.button);
      if (e.button === 0) this.mouseButtons.add('left');
      if (e.button === 2) this.mouseButtons.add('right');
    });
    window.addEventListener('mouseup', (e) => {
      this.mouseButtons.delete(e.button);
      if (e.button === 0) this.mouseButtons.delete('left');
      if (e.button === 2) this.mouseButtons.delete('right');
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      this.wheel += Math.sign(e.deltaY);
    }, { passive: false });

    document.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      const rightDown = this.mouseButtons.has('right') || this.mouseButtons.has(2);
      if (rightDown) {
        this.lookX += e.movementX;
        this.lookY += e.movementY;
      }
      if (!this.mouseFlight || document.pointerLockElement !== this.canvas) return;
      if (rightDown) return;
      const invert = this.invertY ? -1 : 1;
      const aimFactor = this.aiming ? this.aimSensitivity : 1;
      this.mouseStickX = clamp(this.mouseStickX + e.movementX * 0.0028 * this.mouseSensitivity * aimFactor, -1, 1);
      this.mouseStickY = clamp(this.mouseStickY - e.movementY * 0.0028 * this.mouseSensitivity * invert * aimFactor, -1, 1);
    });

    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      if (this.mouseLocked && !locked) this._lastLockLoss = performance.now();
      this.mouseLocked = locked;
      if (!locked) {
        this.mouseStickX = 0;
        this.mouseStickY = 0;
      }
    });
  }

  enable(value) {
    this.enabled = value;
    this.clearHeld();
  }

  clearHeld() {
    this.keys.clear();
    this.mouseButtons.clear();
    this.mousePressed.clear();
    this.mouseStickX = 0;
    this.mouseStickY = 0;
    this.lookX = 0;
    this.lookY = 0;
    this.wheel = 0;
  }

  clearEdges() {
    this.pressed.clear();
    this.mousePressed.clear();
  }

  isDown(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  takeWheel() {
    const value = this.wheel;
    this.wheel = 0;
    return value;
  }

  takeLook() {
    const value = { x: this.lookX, y: this.lookY };
    this.lookX = 0;
    this.lookY = 0;
    return value;
  }

  isMouseButtonDown(button = 0) {
    return this.mouseButtons.has(button);
  }

  hasFlightKeys() {
    return [
      'KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'KeyZ',
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
      'Space', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight',
    ].some((code) => this.keys.has(code));
  }

  mouseDown(button = 0) {
    return (this.mouseLocked || !this.mouseFlight) && this.mouseButtons.has(button);
  }

  mouseWasPressed(button = 0) {
    return (this.mouseLocked || !this.mouseFlight) && this.mousePressed.has(button);
  }

  requestPointerLock() {
    if (!this.mouseFlight || document.pointerLockElement === this.canvas) return;
    try {
      const result = this.canvas.requestPointerLock?.();
      result?.catch?.(() => {});
    } catch { /* pointer lock can be unavailable in embedded browsers */ }
  }

  exitPointerLock() {
    if (document.pointerLockElement) document.exitPointerLock?.();
  }

  getFlightInput(dt, allowMouse = true) {
    const pitchKeys = ((this.isDown('ArrowUp') ? 1 : 0) - (this.isDown('ArrowDown') ? 1 : 0)) * (this.invertPitchKeys ? -1 : 1);
    const rollKeys = (this.isDown('ArrowRight') ? 1 : 0) - (this.isDown('ArrowLeft') ? 1 : 0)
      + (this.isDown('KeyD') ? 1 : 0) - (this.isDown('KeyA') ? 1 : 0);
    const yawKeys = (this.isDown('KeyE') ? 1 : 0) - (this.isDown('KeyQ') ? 1 : 0);
    const throttle = (this.isDown('KeyW') ? 1 : 0) - (this.isDown('KeyS') ? 1 : 0);
    const climb = this.isDown('ShiftLeft') || this.isDown('ShiftRight');
    const descend = this.isDown('ControlLeft') || this.isDown('ControlRight');
    const space = this.isDown('Space');
    const locked = this.mouseLocked && this.mouseFlight && allowMouse;

    let mouseRoll = 0;
    let mousePitch = 0;
    if (locked) {
      mouseRoll = this.mouseStickX;
      mousePitch = this.mouseStickY;
      const decay = Math.exp(-4.2 * dt);
      this.mouseStickX *= decay;
      this.mouseStickY *= decay;
    } else if (!allowMouse) {
      this.mouseStickX = 0;
      this.mouseStickY = 0;
    }

    let pitch = clamp(pitchKeys + mousePitch, -1, 1);
    if (climb && !descend) pitch = 1;
    else if (descend && !climb) pitch = -1;
    return {
      pitch,
      roll: clamp(rollKeys + mouseRoll, -1, 1),
      yaw: clamp(yawKeys, -1, 1),
      throttle,
      afterburner: space,
      maxAfterburner: space && climb,
      climb,
      descend,
      rawPitchKeys: pitchKeys,
    };
  }

  getPointerLockLossAge() {
    return this._lastLockLoss ? performance.now() - this._lastLockLoss : Infinity;
  }
}
