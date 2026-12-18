export interface Scene {
  background: 'notes' | 'fade' | 'space';
  driftSpeed: number;
  growth: number;
  collapse: number;
  radius: number;
  lens: number;
  brightness: number;
  tilt: number;
  edge: string;
  core: string;
  gradient: boolean;
  cycle: boolean;
  cycleSpeed: number;
}

interface Preset { name: string; scene: Scene }

export interface Settings extends Scene {
  trigger: 'idle' | 'leave' | 'system' | 'manual';
  delay: number;
  scope: 'workspace' | 'screen' | 'all';
  fps: 30 | 60;
  presets: Preset[];
}

const reference: Scene = {
  background: 'notes', driftSpeed: 1, growth: 10, collapse: 1.2,
  radius: 0.09, lens: 0.26, brightness: 1, tilt: 0.5, edge: '#ff6600',
  core: '#000000', gradient: true, cycle: true, cycleSpeed: 0.3,
};

export const BUILT_INS: Preset[] = [
  { name: '星环', scene: reference },
  { name: '琥珀', scene: { ...reference, cycle: false } },
  { name: '深空', scene: { ...reference, background: 'space', radius: 0.165, tilt: 0.85,
    driftSpeed: 0.42, edge: '#668eff', cycle: false, brightness: 0.85 } },
  { name: '暮色', scene: { ...reference, background: 'fade', radius: 0.13, tilt: 1.34,
    growth: 18, driftSpeed: 0.55, cycleSpeed: 0.08, brightness: 0.7 } },
];

export const DEFAULTS: Settings = {
  ...reference, trigger: 'idle', delay: 120,
  scope: 'workspace', fps: 60, presets: [],
};

export function readScene(data: Partial<Scene>): Scene {
  const scene: Scene = { ...reference };
  for (const key of ['cycle', 'gradient'] as const) {
    if (typeof data[key] === 'boolean') scene[key] = data[key];
  }
  for (const key of ['edge', 'core'] as const) {
    const color = data[key];
    if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) scene[key] = color;
  }
  if (data.background && ['notes', 'fade', 'space'].includes(data.background)) scene.background = data.background;
  for (const [key, min, max] of [
    ['growth', 1, 60], ['collapse', 0.1, 2], ['radius', 0.03, 0.26], ['lens', 0, 0.6],
    ['brightness', 0, 3], ['tilt', 0, 1.57], ['driftSpeed', 0.1, 2], ['cycleSpeed', 0.05, 1.5],
  ] as const) {
    const value = data[key];
    if (typeof value === 'number' && Number.isFinite(value)) scene[key] = Math.min(max, Math.max(min, value));
  }
  return scene;
}

export function readSettings(data: Partial<Settings> | null): Settings {
  const settings = { ...DEFAULTS, presets: [] as Preset[], ...readScene(data ?? {}) };
  if (!data) return settings;
  if (data.trigger && ['idle', 'leave', 'manual', 'system'].includes(data.trigger)) settings.trigger = data.trigger;
  if (data.scope && ['workspace', 'screen', 'all'].includes(data.scope)) settings.scope = data.scope;
  if (data.fps === 30 || data.fps === 60) settings.fps = data.fps;
  if (typeof data.delay === 'number' && Number.isFinite(data.delay)) settings.delay = Math.min(3600, Math.max(0, data.delay));
  if (Array.isArray(data.presets)) {
    for (const preset of data.presets) {
      if (typeof preset?.name === 'string' && preset.name.trim() && preset.scene) {
        settings.presets.push({ name: preset.name, scene: readScene(preset.scene) });
      }
    }
  }
  return settings;
}
