// CyberPunk-Remastered Configuration
// Centralized game settings for easy balancing

// Network settings
const NETWORK = {
  MAX_PLAYERS: 8,
  UPDATE_RATE: 60, // Hz
  DELTA_COMPRESSION: true,
  RATE_LIMIT_MS: 50, // max 20 messages/sec
};

// Gameplay constants
const GAME = {
  // Difficulty scaling
  DIFFICULTY: {
    GOD: 0,
    BABY: 1,
    EASY: 2,
    SHOOTER: 3, // default
    VETERAN: 4,
    HELL: 5,
  },
  
  // Weapon range (units)
  WEAPONS: {
    PISTOL: 40,
    REVOLVER: 600,
    AK47: 1100,
    SCAR_H: 1500,
    SMG: 1000,
    LMG: 2400,
    SHOTGUN: 2600,
    DMR: 1800,
    SNIPER: 4500,
    ROCKET_LAUNCHER: 2700,
    MINIGUN: 4500,
    PLASMA: 1200,
    SHOTGUN_NADE: 2400,
  },
  
  // Default player stats
  PLAYER: {
    STARTING_HEALTH: 100,
    STARTING_CASH: 500,
    STARTING_ARMOR: 0,
    MAX_HEALTH: 100,
  },
  
  // Wave scaling
  WAVE: {
    ENEMIES_PER_WAVE_BASE: 5,
    ENEMIES_PER_WAVE_LEVEL: 2,
    BOSS_EVERY: 3,
  },
};

// Visual constants
const THEME = {
  BG_COLOR: 0x160a2e,
  FOG_COLOR: 0x160a2e,
  NEON_COLORS: [0xff2e88, 0x3ce8ff, 0xfcee0a, 0xffd23d],
  FONT: 'Chakra Petch',
};

export { NETWORK, GAME, THEME };