// CyberPunk-Remastered Input System
// Handles keyboard, mouse, and gamepad input for the ECS architecture

export class InputSystem {
  constructor() {
    this.keys = {};
    this.buttons = {}; // mouse buttons
    this.mouse = { x: 0, y: 0, movementX: 0, movementY: 0 };
    this.touch = { x: 0, y: 0 };
    this.pointerLocked = false;
    
    // Initialize
    this._bindEvents();
  }
  
  _bindEvents() {
    // Keyboard
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
    });
    
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
    
    // Mouse movement (when pointer locked)
    window.addEventListener('mousemove', (e) => {
      if (this.pointerLocked) {
        this.mouse.movementX = e.movementX;
        this.mouse.movementY = e.movementY;
      }
    });
    
    // Mouse buttons
    window.addEventListener('mousedown', (e) => {
      this.buttons[e.button] = true;
    });
    
    window.addEventListener('mouseup', (e) => {
      this.buttons[e.button] = false;
    });
    
    // Pointer lock change
    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === document.body;
    });
    
    // Resize
    window.addEventListener('resize', () => {
      this._updateCanvasSize();
    });
  }
  
  // Check if key is pressed
  isKeyDown(code) {
    return !!this.keys[code];
  }
  
  // Check if key was just pressed (once per press)
  wasKeyPressed(code) {
    const pressed = this.isKeyDown(code);
    if (pressed && !this._lastKeyState[code]) {
      this._lastKeyState = { ...this.keys };
      return true;
    }
    return false;
  }
  
  // Get mouse position relative to canvas
  getMousePosition(canvas) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: this.mouse.x - rect.left,
      y: this.mouse.y - rect.top,
    };
  }
  
  // Get mouse world position (requires camera)
  getWorldPosition(camera, canvas) {
    const mousePos = this.getMousePosition(canvas);
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(
      new THREE.Vector2(
        (mousePos.x / canvas.clientWidth) * 2 - 1,
        -(mousePos.y / canvas.clientHeight) * 2 + 1
      ),
      camera
    );
    return raycaster;
  }
  
  // Request pointer lock
  requestPointerLock(canvas) {
    canvas.requestPointerLock();
  }
  
  _updateCanvasSize() {
    // Update any canvas references
  }
}