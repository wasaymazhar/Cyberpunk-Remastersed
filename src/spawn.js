// CyberPunk-Remastered Systems - Spawn System
// Handles enemy/robot spawning waves

export class SpawnSystem {
  constructor(world, arenaBounds, playerEntity) {
    this.world = world;
    this.arenaBounds = arenaBounds; // { minX, maxX, minZ, maxZ }
    this.playerEntity = playerEntity;
    this.spawnCooldown = 0;
    this.activeEnemies = new Set();
  }
  
  // Spawn a single enemy at random valid position
  spawnEnemy(enemyType, waveNumber) {
    const rnd = () => Math.random();
    const { minX, maxX, minZ, maxZ } = this.arenaBounds;
    
    // Determine enemy stats based on wave
    const healthBase = 2 + Math.floor(waveNumber / 3);
    const speedBase = 4 + (waveNumber * 0.5);
    
    // Find valid spawn position (not too close to player)
    let position = null;

    const openingFormation = [
      { x: -4, z: -20 },
      { x: 0, z: -24 },
      { x: 4, z: -20 },
    ];
    if (waveNumber === 1 && this.activeEnemies.size < openingFormation.length) {
      position = openingFormation[this.activeEnemies.size];
    } else {
      let attempts = 0;
      do {
        position = {
          x: (rnd() * (maxX - minX)) + minX,
          z: (rnd() * (maxZ - minZ)) + minZ,
        };
        attempts++;
      } while (this._tooCloseToPlayer(position) && attempts < 30);
    }
    
    if (!position) return null;
    
    // Create entity with components
    const enemy = this.world.createEntity({
      Type: enemyType,
      Position: position,
      Velocity: { x: 0, y: 0, z: 0 },
      Size: { x: 1, y: 1.35, z: 0.5 },
      Health: { current: healthBase * (waveNumber + 1), max: healthBase * (waveNumber + 1) },
      Damage: 10 + waveNumber,
      Speed: speedBase,
      AI: {
        type: 'chase',
        state: 'idle',
        target: this.playerEntity,
        speed: speedBase,
      },
      Team: 1, // enemy team
      IsDead: false,
      NetID: `enemy_${Math.random().toString(36).slice(2, 8)}`,
    });
    
    this.activeEnemies.add(enemy.id);
    return enemy;
  }
  
  // Check if position is too close to player
  _tooCloseToPlayer(position, minDistance = 18) {
    const playerPos = this.playerEntity.get('Position');
    if (!playerPos) return true;
    
    const dx = position.x - playerPos.x;
    const dz = position.z - playerPos.z;
    const distance = Math.hypot(dx, dz);
    
    return distance < minDistance;
  }
  
  // Spawn wave of enemies
  spawnWave(enemyTypes, waveNumber) {
    const enemyCount = Math.max(5, 5 + waveNumber * 2);
    const bossEvery = 3;
    const isBossWave = waveNumber % bossEvery === 0;
    
    let spawned = 0;
    let bossSpawned = false;
    
    for (let i = 0; i < enemyCount; i++) {
      // Every 3rd wave, spawn a boss instead of regular enemy
      const type = isBossWave && !bossSpawned ? 'tank' : enemyTypes[Math.floor(Math.random() * enemyTypes.length)];
      const enemy = this.spawnEnemy(type, waveNumber);
      
      if (enemy) spawned++;
      if (isBossWave && !bossSpawned && enemy && Math.random() > 0.5) {
        bossSpawned = true;
      }
    }
    
    return spawned;
  }
  
  // Check if all enemies are dead
  areAllDead() {
    return this.activeEnemies.size === 0;
  }
  
  // Clean up dead enemies
  cleanupDead() {
    const toRemove = [];
    
    for (const [id, entity] of this.world.entities) {
      if (entity.has('IsDead') && entity.get('IsDead')) {
        if (entity.components && entity.components.mesh) {
          // Remove from Three.js scene
          this.world.scene.remove(entity.components.mesh);
          entity.components.mesh.geometry.dispose();
          entity.components.mesh.material.dispose();
        }
        toRemove.push(id);
      }
    }
    
    for (const id of toRemove) {
      this.world.deleteEntity(id);
      this.activeEnemies.delete(id);
    }
  }
}