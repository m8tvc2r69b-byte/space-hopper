// Two full themes. Every element is drawn from the current palette.
export const PALETTES = {
  light: {
    bg: '#F5F1E8',
    bgDots: 'rgba(70, 58, 45, 0.09)',
    shadow: 'rgba(60, 45, 30, 0.13)',
    platform: {
      standard: '#3DBE84',
      moving: '#4C8DF6',
      breaking: '#C79A6C',
      breakingCrack: '#8A6440',
      disappearing: '#E8E2D5',
      disappearingEdge: '#B9AF9E',
      detail: 'rgba(255, 255, 255, 0.55)',
    },
    hero: {
      body: '#FF6B4A',
      horn: '#E04E2E',
      shine: 'rgba(255, 255, 255, 0.42)',
      face: '#2A2522',
      cheek: 'rgba(255, 176, 156, 0.95)',
      glint: '#FFFFFF',
      aura: 'rgba(124, 58, 237, 0.35)',
    },
    monsters: {
      blob: '#8B5CF6', blobDark: '#6A3FD6',
      drifter: '#14A79A', drifterWing: '#8BE3D9',
      spiky: '#E8455F', spikyDark: '#B92D45',
      eyeWhite: '#FFFFFF', pupil: '#2A2522',
    },
    boosts: {
      spring: '#8E96A3', springCap: '#5B6472',
      trampoline: '#EE5A9E', trampolineLegs: '#5B6472',
      propeller: '#F5A623', propellerBlade: '#4C8DF6',
      jetpack: '#6B7686', jetpackTip: '#F5A623',
      flame: '#FF8A3D', flameCore: '#FFD84D',
    },
    projectile: '#2A2522',
    wormhole: {
      halo: 'rgba(124, 58, 237, 0.14)',
      outer: '#7C3AED', mid: '#4F46E5', inner: '#312E81',
      core: '#0F0B26', glint: '#A78BFA',
    },
    debug: { hit: '#E11D48', path: '#0EA5E9', text: '#2A2522' },
    ui: {
      text: '#2A2522', muted: '#7A7066',
      panel: 'rgba(255, 252, 246, 0.95)', border: 'rgba(42, 37, 34, 0.08)',
      accent: '#FF6B4A', accentText: '#FFFFFF',
      button: '#ECE6DA', buttonText: '#2A2522',
    },
    meta: '#F5F1E8',
  },

  dark: {
    bg: '#12141C',
    bgDots: 'rgba(255, 255, 255, 0.16)',
    shadow: 'rgba(0, 0, 0, 0.38)',
    platform: {
      standard: '#46D896',
      moving: '#6AA8FF',
      breaking: '#B58A62',
      breakingCrack: '#6B4C31',
      disappearing: '#2E3446',
      disappearingEdge: '#5D6782',
      detail: 'rgba(255, 255, 255, 0.45)',
    },
    hero: {
      body: '#FF8462',
      horn: '#F0623F',
      shine: 'rgba(255, 255, 255, 0.35)',
      face: '#1C1614',
      cheek: 'rgba(255, 196, 176, 0.9)',
      glint: '#FFFFFF',
      aura: 'rgba(34, 211, 238, 0.4)',
    },
    monsters: {
      blob: '#A78BFA', blobDark: '#7C5CE0',
      drifter: '#2DD4BF', drifterWing: '#99F6E4',
      spiky: '#FB7185', spikyDark: '#D9465F',
      eyeWhite: '#FFFFFF', pupil: '#14161F',
    },
    boosts: {
      spring: '#A3ACBA', springCap: '#CBD2DC',
      trampoline: '#F472B6', trampolineLegs: '#A3ACBA',
      propeller: '#FBBF24', propellerBlade: '#6AA8FF',
      jetpack: '#8792A6', jetpackTip: '#FBBF24',
      flame: '#FF8A3D', flameCore: '#FFE27A',
    },
    projectile: '#F5F1E8',
    wormhole: {
      halo: 'rgba(34, 211, 238, 0.16)',
      outer: '#22D3EE', mid: '#F472B6', inner: '#C084FC',
      core: '#FFFFFF', glint: '#E0FBFF',
    },
    debug: { hit: '#FB7185', path: '#38BDF8', text: '#EEF0F5' },
    ui: {
      text: '#EEF0F5', muted: '#9AA3B5',
      panel: 'rgba(26, 29, 41, 0.95)', border: 'rgba(255, 255, 255, 0.08)',
      accent: '#FF8462', accentText: '#14161F',
      button: '#272C3B', buttonText: '#EEF0F5',
    },
    meta: '#12141C',
  },
};

// Resolve a dotted key like "monsters.blob" against a palette.
export function colorOf(pal, key) {
  let v = pal;
  for (const k of key.split('.')) v = v?.[k];
  return v || '#888';
}
