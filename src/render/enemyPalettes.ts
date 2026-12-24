export interface BiomeShadeRamp {
  light: string;
  mid: string;
  dark: string;
  deep: string;
}

export interface EnemyBiomeTheme {
  id: number;
  name: string;
  primary: BiomeShadeRamp;
  secondary: BiomeShadeRamp;
  arcane: BiomeShadeRamp;
  armor: BiomeShadeRamp;
  glow: {
    bright: string;
    soft: string;
  };
  projectile: string;
  projectileAlt: string;
  telegraphRgb: readonly [number, number, number];
  eye: {
    core: string;
    socket: string;
    pupil: string;
    iris: string;
  };
  accent: {
    highlight: string;
    trim: string;
    rim: string;
  };
  outline: {
    primary: string;
    secondary: string;
    arcane: string;
    armor: string;
  };
}

export const ENEMY_BIOME_THEMES: Record<number, EnemyBiomeTheme> = {
  1: {
    id: 1,
    name: 'Bosque Ámbar',
    primary: {
      light: '#fcd34d',
      mid: '#d97706',
      dark: '#92400e',
      deep: '#451a03',
    },
    secondary: {
      light: '#bef264',
      mid: '#65a30d',
      dark: '#3f6212',
      deep: '#1a2e05',
    },
    arcane: {
      light: '#fde047',
      mid: '#84cc16',
      dark: '#3f6212',
      deep: '#1a2e05',
    },
    armor: {
      light: '#a8a29e',
      mid: '#57534e',
      dark: '#365314',
      deep: '#1c1917',
    },
    glow: {
      bright: '#fde047',
      soft: '#a3e635',
    },
    projectile: '#a3e635',
    projectileAlt: '#fcd34d',
    telegraphRgb: [245, 158, 11],
    eye: {
      core: '#fde047',
      socket: '#451a03',
      pupil: '#1c1917',
      iris: '#a3e635',
    },
    accent: {
      highlight: '#fef3c7',
      trim: '#fbbf24',
      rim: '#fde68a',
    },
    outline: {
      primary: '#451a03',
      secondary: '#1a2e05',
      arcane: '#1a2e05',
      armor: '#1c1917',
    },
  },
  2: {
    id: 2,
    name: 'Ruinas de Cobalto',
    primary: {
      light: '#7dd3fc',
      mid: '#0284c7',
      dark: '#1e3a8a',
      deep: '#0c1938',
    },
    secondary: {
      light: '#5eead4',
      mid: '#0d9488',
      dark: '#115e59',
      deep: '#042f2e',
    },
    arcane: {
      light: '#a5f3fc',
      mid: '#38bdf8',
      dark: '#3730a3',
      deep: '#1e1b4b',
    },
    armor: {
      light: '#cbd5e1',
      mid: '#475569',
      dark: '#1e3a8a',
      deep: '#0f172a',
    },
    glow: {
      bright: '#67e8f9',
      soft: '#38bdf8',
    },
    projectile: '#38bdf8',
    projectileAlt: '#5eead4',
    telegraphRgb: [56, 189, 248],
    eye: {
      core: '#a5f3fc',
      socket: '#0c1938',
      pupil: '#0f172a',
      iris: '#38bdf8',
    },
    accent: {
      highlight: '#e0f2fe',
      trim: '#67e8f9',
      rim: '#bae6fd',
    },
    outline: {
      primary: '#0c1938',
      secondary: '#042f2e',
      arcane: '#1e1b4b',
      armor: '#0f172a',
    },
  },
  3: {
    id: 3,
    name: 'Trono del Gloom',
    primary: {
      light: '#fb7185',
      mid: '#e11d48',
      dark: '#9f1239',
      deep: '#4c0519',
    },
    secondary: {
      light: '#fdba74',
      mid: '#ea580c',
      dark: '#9a3412',
      deep: '#431407',
    },
    arcane: {
      light: '#f0abfc',
      mid: '#a855f7',
      dark: '#6b21a8',
      deep: '#2e0536',
    },
    armor: {
      light: '#94a3b8',
      mid: '#475569',
      dark: '#5b1e36',
      deep: '#180814',
    },
    glow: {
      bright: '#fde047',
      soft: '#f43f5e',
    },
    projectile: '#f43f5e',
    projectileAlt: '#f0abfc',
    telegraphRgb: [244, 63, 94],
    eye: {
      core: '#fde047',
      socket: '#4c0519',
      pupil: '#180814',
      iris: '#f43f5e',
    },
    accent: {
      highlight: '#ffe4e6',
      trim: '#fbbf24',
      rim: '#fda4af',
    },
    outline: {
      primary: '#4c0519',
      secondary: '#431407',
      arcane: '#2e0536',
      armor: '#180814',
    },
  },
};

export function getEnemyBiomeTheme(levelId: number): EnemyBiomeTheme {
  return ENEMY_BIOME_THEMES[levelId] ?? ENEMY_BIOME_THEMES[1];
}
