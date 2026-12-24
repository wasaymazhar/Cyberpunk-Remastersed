// CyberPunk-Remastered Systems - Physics System
// Handles collision detection, movement, and physics for ECS entities

export class PhysicsSystem {
  constructor(world, solids) {
    this.world = world;
    this.solids = solids || []; // array of { x, z, w, d, h } solids
    this.gravity = -9.81;
  }
  
  // Check if position is solid (collides with any solid)
  isSolid(x, z, radius = 0.5) {
    return this.solids.some(s => 
      Math.abs(x - s.x) < (s.w/2 + radius) &&
      Math.abs(z - s.z) < (s.d/2 + radius)
    );
  }
  
  // Move entity, resolving collisions
  moveEntity(entity, dx, dz) {
    const pos = entity.get('Position');
    const size = entity.get('Size') || { x: 1, y: 1, z: 1 };
    
    // Try X axis first
    const newX = pos.x + dx;
    if (!this.isSolid(newX + size.x/2, pos.z, size.x/2) && 
        !this.isSolid(newX - size.x/2, pos.z, size.x/2)) {
      pos.x = newX;
    }
    
    // Try Z axis
    const newZ = pos.z + dz;
    if (!this.isSolid(pos.x, newZ + size.z/2, size.z/2) && 
        !this.isSolid(pos.x, newZ - size.z/2, size.z/2)) {
      pos.z = newZ;
    }
    
    return entity;
  }
  
  // Apply gravity and velocity integration
  applyGravity(entity, dt) {
    const vel = entity.get('Velocity');
    const pos = entity.get('Position');
    
    if (vel) {
      vel.y += this.gravity * dt;
    }
    
    // Integrate position
    if (pos && vel) {
      pos.x += vel.x * dt;
      pos.y += vel.y * dt;
      pos.z += vel.z * dt;
    }
    
    return entity;
  }
  
  // Check if entity is on ground
  isOnGround(entity, maxCheckY = 2.0) {
    const pos = entity.get('Position');
    const vel = entity.get('Velocity');
    const size = entity.get('Size') || { x: 1, y: 1, z: 1 };
    
    // Cast downwards from entity position
    const checkX = pos.x;
    const checkZ = pos.z;
    const checkY = pos.y - size.y/2; // bottom of entity
    
    // Check if below ground level
    return checkY <= 0; // simplified ground check
  }
  
  // Resolve collision with wall
  resolveCollision(entity, axis, penetration) {
    const pos = entity.get('Position');
    const vel = entity.get('Velocity');
    
    if (axis === 'x') {
      pos.x -= penetration;
      if (vel) vel.x = 0;
    } else if (axis === 'z') {
      pos.z -= penetration;
      if (vel) vel.z = 0;
    }
    
    return entity;
  }
}