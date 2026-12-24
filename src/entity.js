// CyberPunk-Remastered ECS - Entity Component System
// Lightweight ECS for managing hundreds of entities efficiently

// Component types - plain data objects
const Components = {
  // Position & Movement
  Position: { x: 0, y: 0, z: 0 },
  Velocity: { x: 0, y: 0, z: 0 },
  Acceleration: { x: 0, y: 0, z: 0 },
  
  // Physics
  Size: { x: 1, y: 1, z: 1 },
  Mass: 1,
  
  // Combat
  Health: { current: 100, max: 100, taken: 1.0 },
  Damage: 10,
  Team: 0, // 0=player, 1=enemy, 2=neutral
  
  // AI
  AI: {
    type: 'wander', // wander, chase, shoot, flee, boss
    state: 'idle', // idle, moving, attacking, dead
    target: null, // entity reference
    speed: 4.0,
    turnSpeed: 3.0,
  },
  
  // Rendering
  Mesh: null, // Three.js Mesh reference
  MaterialColor: 0xffffff,
  Visible: true,
  
  // Network
  NetID: null, // Server-assigned ID
  Username: 'Player',
  LastUpdate: 0, // timestamp for delta compression
  PositionDelta: { x: 0, y: 0, z: 0 }, // for compression
  RotationDelta: 0,
  
  // Gameplay
  Score: 0,
  Cash: 0,
  KillStreak: 0,
  IsDead: false,
  RespawnTimer: 0,
};

// Entity class - minimal wrapper
class Entity {
  constructor(id, components = {}) {
    this.id = id;
    this.components = {};
    this._lastUpdate = performance.now();
    
    // Initialize components
    for (const [key, value] of Object.entries(components)) {
      this.components[key] = value;
    }
  }
  
  // Get component by type
  get(type) {
    return this.components[type];
  }
  
  // Set component value
  set(type, value) {
    this.components[type] = value;
    return this;
  }
  
  // Has component
  has(type) {
    return type in this.components;
  }
  
  // Delete component
  delete(type) {
    delete this.components[type];
  }
  
  // Update timestamp
  updateTimestamp() {
    this._lastUpdate = performance.now();
  }
  
  // Get age in ms
  getAge() {
    return performance.now() - this._lastUpdate;
  }
}

// ECS World - manages entities and systems
class World {
  constructor() {
    this.entities = new Map(); // id -> Entity
    this.systems = new Map(); // system name -> system object
    this.nextID = 1;
    this._timestep = 1/60; // 60 FPS
  }
  
  // Create new entity with optional components
  createEntity(components = {}) {
    const entity = new Entity(this.nextID++, components);
    this.entities.set(entity.id, entity);
    return entity;
  }
  
  // Get entity by ID
  getEntity(id) {
    return this.entities.get(id);
  }
  
  // Delete entity
  deleteEntity(id) {
    const entity = this.entities.get(id);
    if (entity) {
      this.entities.delete(id);
    }
  }
  
  // Update all systems
  update(deltaTime) {
    const now = performance.now();
    
    // Update each system
    for (const [name, system] of this.systems) {
      if (system.update) {
        system.update(this, deltaTime, now);
      }
    }
    
    // Update entity timestamps
    for (const entity of this.entities.values()) {
      entity.updateTimestamp();
    }
  }
  
  // Register a system
  registerSystem(name, system) {
    this.systems.set(name, {
      name,
      ...system,
    });
  }
}

export { Components, Entity, World };