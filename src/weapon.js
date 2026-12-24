// CyberPunk-Remastered Systems - Weapon System
// Handles weapon switching, firing, and damage calculation

export class WeaponSystem {
  constructor(world) {
    this.world = world;
    this.weapons = new Map();
    this.currentWeapon = null;
    this.fireCooldown = 0;
    this.reloading = false;
  }
  
  // Add a weapon definition to player
  addWeapon(weaponDef) {
    this.weapons.set(weaponDef.name, weaponDef);
    if (!this.currentWeapon) {
      this.currentWeapon = weaponDef.name;
    }
  }
  
  // Switch to a specific weapon
  switchWeapon(name) {
    if (this.weapons.has(name)) {
      this.currentWeapon = name;
      return true;
    }
    return false;
  }
  
  // Get current weapon definition
  getCurrentWeapon() {
    return this.weapons.get(this.currentWeapon) || null;
  }
  
  // Try to fire current weapon
  tryFire(camera, raycaster, world, inputSystem) {
    const weapon = this.getCurrentWeapon();
    if (!weapon) return false;
    
    // Check cooldown
    if (this.fireCooldown > 0) {
      this.fireCooldown -= performance.now() - this.world._lastTime;
      if (this.fireCooldown < 0) this.fireCooldown = 0;
      return false;
    }
    
    // Check ammo
    if (weapon.ammoCurrent <= 0) {
      this.startReload();
      return false;
    }
    
    // Raycast from camera
    const origin = new THREE.Vector3();
    camera.getWorldDirection(origin);
    origin.multiplyScalar(weapon.range);
    origin.add(camera.position);
    
    const ray = new THREE.Raycaster(camera.position, origin.clone().sub(camera.position).normalize(), 0, weapon.range);
    const intersects = ray.intersectObjects(world.scene.children, true);
    
    if (intersects.length > 0) {
      const hit = intersects[0];
      this._applyDamage(hit, weapon);
      
      // Create muzzle flash effect
      this._spawnMuzzleFlash(hit.point, weapon.color);
      
      // Create tracer effect
      this._spawnTracer(camera.position, hit.point, weapon.tracerColor);
    }
    
    // Apply recoil and cooldown
    this.fireCooldown = weapon.fireRate;
    weapon.ammoCurrent--;
    
    // Play sound (placeholder)
    // this._playShotSound();
    
    return true;
  }
  
  // Apply damage to hit target
  _applyDamage(hit, weapon) {
    let entity = hit.object.userData.entity;
    if (!entity) return;
    
    // Calculate damage based on hit location
    const damage = weapon.damage;
    const hitPoint = hit.point;
    const entityPos = new THREE.Vector3();
    
    // Simple hit detection - check if hit is on entity's bounding box
    const boundingBox = new THREE.Box3().setFromObject(hit.object);
    const center = boundingBox.getCenter(new THREE.Vector3());
    
    // Deal damage
    if (entity.Health) {
      entity.Health.current -= damage;
      entity.Health.current = Math.max(0, entity.Health.current);
      
      // Check if dead
      if (entity.Health.current <= 0) {
        entity.IsDead = true;
        entity.Health.current = 0;
        
        // Trigger death event
        this._onEntityDeath(entity, hit);
      }
    }
  }
  
  _onEntityDeath(entity, hit) {
    // Mark for removal in next physics update
    entity.IsDead = true;
    
    // Award cash to player
    // this._awardCash(entity.CashValue || 0);
  }
  
  startReload() {
    this.reloading = true;
    setTimeout(() => {
      this.reloading = false;
      const weapon = this.getCurrentWeapon();
      if (weapon) {
        weapon.ammoCurrent = weapon.ammoMax;
      }
    }, weapon.reloadTime || 2000);
  }
  
  _spawnMuzzleFlash(position, color) {
    // Create temporary flash effect
    const geometry = new THREE.SphereGeometry(0.1, 4, 4);
    const material = new THREE.MeshBasicMaterial({ color: color || 0xffd23d, transparent: true, opacity: 0.8 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(position);
    
    // Add to scene temporarily
    // this.world.scene.add(mesh);
    // Remove after short time
    // setTimeout(() => this.world.scene.remove(mesh), 100);
  }
  
  _spawnTracer(start, end, color) {
    // Create line for tracer effect
    const geometry = new THREE.BufferGeometry().setFromPoints([start, end]);
    const material = new THREE.LineBasicMaterial({ color: color || 0x3ce8ff });
    const line = new THREE.Line(geometry, material);
    // this.world.scene.add(line);
    // Remove after short time
    // setTimeout(() => this.world.scene.remove(line), 50);
  }
}