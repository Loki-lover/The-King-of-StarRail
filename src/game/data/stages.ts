import { toFixed } from '@engine/math/fixed';
import type { StageDef } from '@engine/types/stage';

/**
 * Pixel-exact stage definitions matching the 720x405 hi-bit pixel stage art in public/assets/stages/.
 */
export const PENACONY_STAGE: StageDef = {
  id: 'penacony',
  name: '匹诺康尼 · 黄金的时刻',
  englishName: 'PENACONY · GOLDEN HOUR',
  subtitle: '浮空黄铜天台 · 三跃层竞技场',
  backgroundUrl: './assets/stages/penacony.png',
  floorImageY: 352,
  platformStyle: 'penacony_gold',
  accentColor: '#fbbf24',
  secondaryColor: '#4ef2c8',
  platforms: [
    {
      id: 'penacony_left',
      x: toFixed(76),
      y: toFixed(106),
      width: toFixed(192),
      oneWay: true,
    },
    {
      id: 'penacony_right',
      x: toFixed(452),
      y: toFixed(106),
      width: toFixed(192),
      oneWay: true,
    },
    {
      id: 'penacony_top',
      x: toFixed(252),
      y: toFixed(200),
      width: toFixed(216),
      oneWay: true,
    },
  ],
};

export const HERTA_STAGE: StageDef = {
  id: 'herta',
  name: '黑塔空间站 · 星穹泊位',
  englishName: 'HERTA STATION · DOCKING BAY',
  subtitle: '全息甲板平台 · 星穹列车观景台',
  backgroundUrl: './assets/stages/herta.png',
  floorImageY: 334,
  platformStyle: 'herta_holo',
  accentColor: '#38bdf8',
  secondaryColor: '#5eead4',
  platforms: [
    {
      id: 'herta_left',
      x: toFixed(116),
      y: toFixed(102),
      width: toFixed(168),
      oneWay: true,
    },
    {
      id: 'herta_right',
      x: toFixed(436),
      y: toFixed(102),
      width: toFixed(168),
      oneWay: true,
    },
    {
      id: 'herta_top',
      x: toFixed(278),
      y: toFixed(194),
      width: toFixed(164),
      oneWay: true,
    },
  ],
};

export const STAGE_LIST: readonly StageDef[] = [PENACONY_STAGE, HERTA_STAGE];

export const STAGE_MAP: Record<string, StageDef> = {
  [PENACONY_STAGE.id]: PENACONY_STAGE,
  [HERTA_STAGE.id]: HERTA_STAGE,
};

export function getStageDef(id: string): StageDef {
  return STAGE_MAP[id] ?? PENACONY_STAGE;
}
