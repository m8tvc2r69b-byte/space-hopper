// ============================================================================
//  SPACE HOPPER — TUNING
//  Every gameplay number lives in this file. Units are "world units" (the
//  playfield is always 400 units wide and scaled to the screen) and seconds.
//  World Y points UP: bigger y = higher.
// ============================================================================

export const CONFIG = {
  world: {
    width: 400,          // logical playfield width
    maxAspect: 0.62,     // on wide screens the game becomes a portrait column (width / height)
  },

  physics: {
    stepHz: 120,         // fixed physics rate, independent of the screen refresh (60/120 Hz)
    maxFrameTime: 0.25,  // longest frame gap we simulate (avoids a catch-up spiral after a stall)
    gravity: 1500,       // units / s²
    jumpVelocity: 800,   // normal bounce. Jump height = v² / 2g ≈ 213 units
    maxSpeedX: 420,      // top horizontal speed (units / s)
    steerResponse: 12,   // how quickly horizontal speed follows the input (higher = snappier)
  },

  hopper: {
    radius: 18,
    footFraction: 0.7,     // part of the width that counts as "feet" for landing
    squashStiffness: 700,  // squash & stretch spring
    squashDamping: 14,
    landSquash: 0.3,       // how flat it gets on landing (0..0.4)
  },

  camera: {
    followLine: 0.48,    // camera scrolls up once the hopper is above this fraction of the screen
    startOffset: 140,    // start platform sits this far above the bottom edge
  },

  input: {
    deadzoneDeg: 2,          // tilt smaller than this is ignored
    fullTiltDeg: 22,         // tilt (at sensitivity 1×) that gives full speed
    smoothing: 0.35,         // low-pass factor per sensor event (0..1, lower = smoother)
    sensitivityMin: 0.5,
    sensitivityMax: 2,
    sensitivityDefault: 1,
  },

  shooting: {
    cooldown: 0.22,      // seconds between shots
    speed: 950,
    radius: 5,
  },

  platform: {
    width: 64,
    height: 14,
    pathMoveRange: 70,   // max half-range of a moving platform that is part of the guaranteed path
    minMoveRange: 24,    // below this, a "moving" platform is made static instead
    vanishTime: 0.3,     // fade-out of a used disappearing platform
  },

  generation: {
    // HARD SAFETY LIMITS — keep the guaranteed path reachable.
    maxGapFraction: 0.75,   // a path gap is never more than this × jump height (≈160)
    reachSafety: 0.7,       // only use this fraction of the true horizontal reach
    corridorPad: 12,        // extra clearance around the path kept free of monsters / wormholes
    extraMargin: 16,        // extra platforms keep this far from path platforms vertically
    extraClearance: 18,     // min vertical distance between overlapping platforms
    lookAhead: 600,         // generate this far above the top of the screen
    hazardBand: 100,        // monster / wormhole chances are rolled once per this much height
    boostMinHeight: 250,
  },

  boosts: {
    // chance per eligible platform (standard or moving)
    spring:     { chance: 0.045, velocity: 1250 },
    trampoline: { chance: 0.02,  velocity: 1650, flipTime: 0.8 },
    propeller:  { chance: 0.012, speed: 620,  duration: 3.0 },
    jetpack:    { chance: 0.006, speed: 1050, duration: 3.2 },
    invulnGrace: 0.5,       // invulnerable for this long after any flight ends
  },

  monsters: {
    startHeight: 1500,      // no monsters below this height
    minSpacing: 650,        // min height between two monsters
    hitScale: 0.85,         // monster hit radius = radius × this
    stompBounce: 850,
    types: {
      blob:    { radius: 21, weight: 1.0, bob: 4 },                                  // static
      drifter: { radius: 19, weight: 1.0, bob: 3, minHeight: 3000,                   // drifts side to side
                 speed: [50, 110], range: [50, 140] },
      spiky:   { radius: 22, weight: 0.8, bob: 10, minHeight: 6000 },                // static, bobs up and down
    },
  },

  wormhole: {
    radius: 30,
    startHeight: 2500,     // none below this height
    minGap: 4000,          // min height between two wormholes
    chance: 0.05,          // per hazard band, once the gap allows
    launchSpeed: 1000,
    launchDuration: 2.4,
    wipeTime: 0.5,         // circular theme wipe duration
  },
};

// ----------------------------------------------------------------------------
//  DIFFICULTY MODES
//  Each value is [start, end]. Difficulty t goes 0 → 1 linearly from height 0
//  to `rampHeight` (smaller rampHeight = faster ramp), and every value is
//  interpolated between start and end. Chances are probabilities (0..1).
// ----------------------------------------------------------------------------
export const MODES = {
  easy: {
    label: 'Easy',
    rampHeight: 60000,
    gapMin:            [22, 60],     // vertical gap between path platforms
    gapMax:            [70, 135],
    extraPlatforms:    [1.4, 0.5],   // extra (off-path) platforms per path step
    pathMoving:        [0.0, 0.25],  // share of path platforms that move
    pathDisappearing:  [0.0, 0.12],  // share of path platforms that vanish after one use
    extraBreaking:     [0.10, 0.35], // share of extras that are breaking
    extraMoving:       [0.08, 0.30],
    extraDisappearing: [0.02, 0.10],
    moveSpeed:         [45, 90],
    monsterChance:     [0.03, 0.08], // per hazard band (100 units)
  },
  normal: {
    label: 'Normal',
    rampHeight: 35000,
    gapMin:            [30, 75],
    gapMax:            [85, 150],
    extraPlatforms:    [1.1, 0.35],
    pathMoving:        [0.05, 0.35],
    pathDisappearing:  [0.02, 0.18],
    extraBreaking:     [0.15, 0.45],
    extraMoving:       [0.12, 0.35],
    extraDisappearing: [0.04, 0.12],
    moveSpeed:         [55, 115],
    monsterChance:     [0.05, 0.12],
  },
  hard: {
    label: 'Hard',
    rampHeight: 20000,
    gapMin:            [45, 95],
    gapMax:            [110, 160],
    extraPlatforms:    [0.8, 0.25],
    pathMoving:        [0.12, 0.45],
    pathDisappearing:  [0.05, 0.22],
    extraBreaking:     [0.25, 0.55],
    extraMoving:       [0.15, 0.35],
    extraDisappearing: [0.05, 0.10],
    moveSpeed:         [70, 140],
    monsterChance:     [0.07, 0.16],
  },
};
