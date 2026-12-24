// CyberPunk-Remastered - Main Game Loop (Web Worker Friendly)
// This file runs the core game loop that can be executed in a Web Worker

import { World } from './entity.js';
import { InputSystem } from './input.js';
import { PhysicsSystem } from './physics.js';
import { RenderingSystem } from './rendering.js';
import { SpawnSystem } from './spawn.js';
import { WeaponSystem } from './weapon.js';
import { GAME } from './config.js';
import { BlackoutMode } from './blackout.js';

const Config = { GAME };

let gameWorld = null;
let renderingSys = null;
let physicsSys = null;
let spawnSys = null;
let weaponSys = null;
let inputSys = null;
let blackoutSys = null;

let lastTime = 0;
let accumulator = 0;
const dtFixed = 1 / 60; // 60 FPS fixed timestep

// Initialize the game
function init(canvas, options = {}) {
  // Create ECS world
  gameWorld = new World();
  
  // Initialize systems
  physicsSys = new PhysicsSystem(gameWorld, options.solids || []);
  renderingSys = new RenderingSystem(gameWorld, canvas, {
    ...(options.rendering || {}),
    mode: options.mode,
  });
  spawnSys = new SpawnSystem(gameWorld, options.arenaBounds || { minX: -30, maxX: 30, minZ: -30, maxZ: 30 });
  weaponSys = new WeaponSystem(gameWorld);
  inputSys = new InputSystem();
  
  // Setup input callbacks
  // Create player entity
  const player = gameWorld.createEntity({
    Type: 'player',
    Position: { x: 0, y: 0, z: 0 },
    Velocity: { x: 0, y: 0, z: 0 },
    Size: { x: 0.5, y: 1.8, z: 0.5 },
    Health: { current: Config.GAME.PLAYER.STARTING_HEALTH, max: Config.GAME.PLAYER.STARTING_HEALTH },
    Team: 0,
    Score: 0,
    Cash: Config.GAME.PLAYER.STARTING_CASH,
    NetID: 'player_local',
  });
  
  // Assign camera to player (handled in rendering)
  renderingSys.camera.userData.entityID = player.id;
  
  spawnSys.playerEntity = player;
  if (options.mode === 'blackout') {
    blackoutSys = new BlackoutMode({
      world: gameWorld,
      rendering: renderingSys,
      input: inputSys,
      player,
      gameState: options.gameState,
    });
  } else {
    spawnSys.spawnWave(['basic', 'runner', 'tank'], 1);
    updateArenaHud(player);
  }
  
  // Start game loop
  lastTime = performance.now();
  runGameLoop();
  
  return { world: gameWorld, systems: { physics: physicsSys, render: renderingSys, spawn: spawnSys, weapon: weaponSys, input: inputSys }, blackout: blackoutSys };
}

// Core game loop - runs at fixed timestep
function runGameLoop() {
  const now = performance.now();
  const deltaTime = (now - lastTime) / 1000; // seconds
  lastTime = now;
  accumulator += deltaTime;
  
  // Fixed timestep updates
  while (accumulator >= dtFixed) {
    updateGameLogic(dtFixed);
    accumulator -= dtFixed;
  }
  
  // Render (as fast as possible)
  renderFrame();
  
  // Continue loop
  requestAnimationFrame(runGameLoop);
}

// Update all game logic
function updateArenaHud(player) {
  const health = player.get('Health');
  const healthPercent = Math.max(0, Math.min(100, health.current / health.max * 100));
  document.getElementById('top').textContent = `WAVE 1 | ${spawnSys.activeEnemies.size} HOSTILES`;
  document.getElementById('hp').firstElementChild.textContent = `HEALTH ${Math.ceil(health.current)}`;
  document.getElementById('bar').firstElementChild.style.width = `${healthPercent}%`;
  document.getElementById('am').textContent = 'READY';
}

function updateGameLogic(dt) {
  if (blackoutSys) {
    blackoutSys.update(dt);
    return;
  }
  
  // Player movement input
  const moveSpeed = 5.0;
  const player = gameWorld.getEntity(1); // assuming player ID 1
  
  if (player) {
    const pos = player.get('Position');
    const vel = player.get('Velocity');
    
    // W, A, S, D movement
    let dx = 0;
    let dz = 0;
    if (inputSys.isKeyDown('KeyW')) {
      dz -= moveSpeed * dt;
    }
    if (inputSys.isKeyDown('KeyS')) {
      dz += moveSpeed * dt;
    }
    if (inputSys.isKeyDown('KeyA')) {
      dx -= moveSpeed * dt;
    }
    if (inputSys.isKeyDown('KeyD')) {
      dx += moveSpeed * dt;
    }
    
    // Apply physics and collision
    physicsSys.moveEntity(player, dx, dz);
    
    // Update camera position to follow player
    if (renderingSys) {
      renderingSys.camera.position.set(pos.x, 1.7 + pos.y, pos.z);
    }
  }
  
  // Update spawning system
  if (spawnSys) {
    spawnSys.cleanupDead();
    updateArenaHud(player);
  }
  
  // Update weapons
  if (weaponSys && weaponSys.fireCooldown > 0) {
    weaponSys.fireCooldown -= dt;
  }

  // Network delta compression would happen here for multiplayer
}

// Render a frame
function renderFrame() {
  if (renderingSys) {
    renderingSys._render();
  }
}

// Public API for external use
export { init, runGameLoop, updateGameLogic, renderFrame, Config };