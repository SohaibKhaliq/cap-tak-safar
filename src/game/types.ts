export type GamePhase = 'start' | 'fill' | 'ride' | 'cap' | 'finish';

export type ObstacleType =
  | 'speed_breaker'
  | 'pothole'
  | 'goat'
  | 'rickshaw'
  | 'truck'
  | 'rain'
  | 'baraat'
  | 'naka'
  | 'mud'
  | 'construction';

export type PowerUpType = 'herb' | 'shield' | 'slow' | 'magnet';

export interface ObstacleMeta {
  type: ObstacleType;
  label: string;
  ribbon: string;
  spill: number;
  jumpable: boolean;
  fullWidth: boolean;
  severity: 1 | 2 | 3;
}

export const OBSTACLE_CATALOG: Record<ObstacleType, ObstacleMeta> = {
  speed_breaker: {
    type: 'speed_breaker',
    label: 'Speed Breaker',
    ribbon: 'Speed Breaker! Brake ya jump!',
    spill: 6,
    jumpable: true,
    fullWidth: true,
    severity: 1,
  },
  pothole: {
    type: 'pothole',
    label: 'Gaddha',
    ribbon: 'Gaddha! Side pe niklo!',
    spill: 8,
    jumpable: true,
    fullWidth: false,
    severity: 2,
  },
  goat: {
    type: 'goat',
    label: 'Bakri',
    ribbon: 'Bakri! Aage se niklo!',
    spill: 9,
    jumpable: true,
    fullWidth: false,
    severity: 2,
  },
  rickshaw: {
    type: 'rickshaw',
    label: 'Rickshaw',
    ribbon: 'Rickshaw! Raasta tang hai',
    spill: 12,
    jumpable: false,
    fullWidth: false,
    severity: 3,
  },
  truck: {
    type: 'truck',
    label: 'Truck',
    ribbon: 'Truck! Horn suno, hatt jao!',
    spill: 15,
    jumpable: false,
    fullWidth: false,
    severity: 3,
  },
  rain: {
    type: 'rain',
    label: 'Baarish',
    ribbon: 'Baarish! Road phislan hai!',
    spill: 0, // Continuous balance hazard
    jumpable: false,
    fullWidth: true,
    severity: 2,
  },
  baraat: {
    type: 'baraat',
    label: 'Baraat',
    ribbon: 'Baraat! Dhol se bach ke!',
    spill: 10,
    jumpable: false,
    fullWidth: false,
    severity: 2,
  },
  naka: {
    type: 'naka',
    label: 'Traffic Naka',
    ribbon: 'Traffic Naka! Slow ho jao!',
    spill: 11,
    jumpable: true,
    fullWidth: false,
    severity: 2,
  },
  mud: {
    type: 'mud',
    label: 'Keechar',
    ribbon: 'Keechar! Jump maaro ya bacho!',
    spill: 6,
    jumpable: true,
    fullWidth: false,
    severity: 1,
  },
  construction: {
    type: 'construction',
    label: 'Kaam Jaari',
    ribbon: 'Kaam Jaari! Diversion lo!',
    spill: 12,
    jumpable: false,
    fullWidth: false,
    severity: 3,
  },
};

export const MAX_OIL_ML = 145;
export const PERFECT_MIN_ML = 138;
export const RIDE_DURATION_TARGET_S = 68; // ~65-72 seconds ride
export const LANE_WIDTH = 2.55;
export const LANE_POSITIONS = [-LANE_WIDTH, 0, LANE_WIDTH] as const;
export const ROAD_LENGTH = 1750; // Total forward world distance for ~68s ride at avg ~25.5 u/s

export interface HudSnapshot {
  oilMl: number;
  timeLeftS: number;
  elapsedS: number;
  progressPct: number; // 0..100
  speedKmh: number;
  bottleTilt: number; // -1..1 (0 = dead center balanced)
  isSpilling: boolean;
  isBraking: boolean;
  isJumping: boolean;
  isRaining: boolean;
  hasShield: boolean;
  slowLeftS: number;
  magnetLeftS: number;
  combo: number;
  maxCombo: number;
  dodges: number;
  warning: {
    label: string;
    ribbon: string;
    severity: 1 | 2 | 3;
  } | null;
  toast: {
    text: string;
    sub?: string;
    kind: 'good' | 'warn' | 'power';
    seq: number;
  } | null;
  paused: boolean;
  isPortrait: boolean;
}

export interface RewardTier {
  tierTitle: string;
  discountLabel: string;
  prefix: string;
  code: string;
  note: string;
}

export function computeReward(oilMl: number): RewardTier {
  const rounded = Math.max(0, Math.round(oilMl));
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  if (rounded > 130) {
    return {
      tierTitle: 'Ustaad Rider!',
      discountLabel: 'Rs 200 OFF',
      prefix: 'CAP200',
      code: `CAP200-${suffix}`,
      note: 'Zabardast balance! 130ml se zyada oil bacha liya.',
    };
  }
  if (rounded >= 110) {
    return {
      tierTitle: 'Badiya Safar!',
      discountLabel: 'Rs 150 OFF',
      prefix: 'CAP150',
      code: `CAP150-${suffix}`,
      note: 'Khoob chalaya! Cap time par lag gaya.',
    };
  }
  if (rounded >= 90) {
    return {
      tierTitle: 'Accha Safar!',
      discountLabel: 'Rs 100 OFF',
      prefix: 'CAP100',
      code: `CAP100-${suffix}`,
      note: 'Safar poora hua — agle round mein Rs 200 jeeto!',
    };
  }
  return {
    tierTitle: 'Cap Pahunch Gaya!',
    discountLabel: 'Free Delivery',
    prefix: 'CAPFD',
    code: `CAPFD-${suffix}`,
    note: 'Oil thora gir gaya, magar Free Delivery pakki hai!',
  };
}
