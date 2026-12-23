import { STAGE_HEIGHT, STAGE_WIDTH } from '@engine/core/constants';
import { toFixed } from '@engine/math/fixed';
import type { StageDef } from '@engine/types/stage';

/**
 * Penacony: Golden Hour — Pure Hand-Painted BVN-Style Panoramic Stage (1280×720, >3.1× original area).
 * All playable architectural ledges are aligned 1:1 to the painted pixel artwork with ZERO visual
 * platform markers drawn over the scene:
 * - Bottom main floor: ornate champagne-gold & dark marble boulevard (`floorImageY = 636`)
 * - Right hovering vintage limousine hood (`y=112`) & flat roof (`y=147`)
 * - Left gilded brass boutique balcony (`y=192`)
 * - Center-right grand Art Deco theater canopy (`y=244`)
 * - Upper-left ornamental golden skybridge (`y=396`)
 */
export const PENACONY_STAGE: StageDef = {
  id: 'penacony',
  name: '匹诺康尼 · 黄金的时刻',
  englishName: 'PENACONY · GOLDEN HOUR',
  subtitle: '无缝手绘黄金都会 · 精品阳台 / 盛会雨棚 / 悬浮豪车 / 黄金天桥',
  renderMode: 'illustrated',
  backgroundUrl: './assets/stages/penacony_bvn.png',
  width: toFixed(1280),
  height: 720,
  floorImageY: 636,
  spawnP1X: toFixed(490),
  spawnP2X: toFixed(790),
  platformStyle: 'penacony_gold',
  accentColor: '#fbbf24',
  secondaryColor: '#4ef2c8',
  zones: [
    {
      id: 'penacony_west',
      name: '黄金精品街 · 阳台与天桥',
      englishName: 'BOUTIQUE BALCONY & SKYBRIDGE',
      minX: toFixed(0),
      maxX: toFixed(460),
    },
    {
      id: 'penacony_center',
      name: '白日梦主大道 · 盛会剧院',
      englishName: 'GOLDEN HOUR BOULEVARD',
      minX: toFixed(460),
      maxX: toFixed(920),
    },
    {
      id: 'penacony_east',
      name: '复古车廊 · 悬浮豪车泊位',
      englishName: 'HOVER LIMOUSINE PROMENADE',
      minX: toFixed(920),
      maxX: toFixed(1280),
    },
  ],
  groundProfile: [
    { x: toFixed(0), y: toFixed(0) },
    { x: toFixed(1280), y: toFixed(0) },
  ],
  platforms: [
    // Index 0: single-jump reachable hovering limousine hood step-up (`y=112` over `y=0`)
    {
      id: 'penacony_limo_hood',
      x: toFixed(974),
      y: toFixed(112),
      width: toFixed(80),
      oneWay: true,
      kind: 'invisible_ledge',
      label: '悬浮豪车车头',
    },
    {
      id: 'penacony_limo_roof',
      x: toFixed(1052),
      y: toFixed(147),
      width: toFixed(164),
      oneWay: true,
      kind: 'invisible_ledge',
      label: '悬浮豪车车顶',
    },
    {
      id: 'penacony_left_balcony',
      x: toFixed(0),
      y: toFixed(192),
      width: toFixed(316),
      oneWay: true,
      kind: 'invisible_ledge',
      label: '左侧黄铜阳台',
    },
    {
      id: 'penacony_theater_canopy',
      x: toFixed(606),
      y: toFixed(244),
      width: toFixed(402),
      oneWay: true,
      kind: 'invisible_ledge',
      label: '盛会剧院黄金雨棚',
    },
    {
      id: 'penacony_skybridge',
      x: toFixed(162),
      y: toFixed(396),
      width: toFixed(468),
      oneWay: true,
      kind: 'invisible_ledge',
      label: '左上角黄金天桥',
    },
  ],
  bouncePads: [],
};

export const HERTA_STAGE: StageDef = {
  id: 'herta',
  name: '黑塔空间站 · 星穹泊位',
  englishName: 'HERTA STATION · DOCKING BAY',
  subtitle: '3×全景轨道泊位 · 奇物装卸区 / 星穹列车主甲板 / 舰桥观测廊',
  renderMode: 'procedural',
  backgroundUrl: './assets/stages/herta_sky.png',
  width: STAGE_WIDTH,
  height: STAGE_HEIGHT,
  floorImageY: 468,
  spawnP1X: toFixed(950),
  spawnP2X: toFixed(1210),
  platformStyle: 'herta_holo',
  accentColor: '#38bdf8',
  secondaryColor: '#5eead4',
  zones: [
    {
      id: 'herta_west',
      name: '西区 · 奇物装卸泊位',
      englishName: 'CARGO LOADING BAY',
      minX: toFixed(0),
      maxX: toFixed(720),
    },
    {
      id: 'herta_center',
      name: '中区 · 星穹列车主甲板',
      englishName: 'EXPRESS DOCKING DECK',
      minX: toFixed(720),
      maxX: toFixed(1440),
    },
    {
      id: 'herta_east',
      name: '东区 · 舰桥观测廊道',
      englishName: 'COMMAND OBSERVATORY',
      minX: toFixed(1440),
      maxX: STAGE_WIDTH,
    },
  ],
  groundProfile: [
    { x: toFixed(0), y: toFixed(42) },
    { x: toFixed(500), y: toFixed(42) },
    { x: toFixed(620), y: toFixed(0) },
    { x: toFixed(1540), y: toFixed(0) },
    { x: toFixed(1660), y: toFixed(50) },
    { x: STAGE_WIDTH, y: toFixed(50) },
  ],
  platforms: [
    {
      id: 'herta_gangway_left',
      x: toFixed(770),
      y: toFixed(94),
      width: toFixed(184),
      oneWay: true,
      kind: 'herta_gangway',
      label: '左舷登车栈桥',
    },
    {
      id: 'herta_gangway_right',
      x: toFixed(1206),
      y: toFixed(94),
      width: toFixed(184),
      oneWay: true,
      kind: 'herta_gangway',
      label: '右舷登车栈桥',
    },
    {
      id: 'herta_holo_bridge',
      x: toFixed(968),
      y: toFixed(184),
      width: toFixed(224),
      oneWay: true,
      kind: 'herta_holo_bridge',
      label: '全息主控天桥',
    },
    {
      id: 'herta_cargo_low',
      x: toFixed(96),
      y: toFixed(118),
      width: toFixed(188),
      oneWay: true,
      kind: 'herta_cargo',
      label: '星际集装箱堆垛',
    },
    {
      id: 'herta_cargo_mid',
      x: toFixed(326),
      y: toFixed(140),
      width: toFixed(168),
      oneWay: true,
      kind: 'herta_gangway',
      label: '液压装卸连桥',
    },
    {
      id: 'herta_gantry_top',
      x: toFixed(154),
      y: toFixed(224),
      width: toFixed(232),
      oneWay: true,
      kind: 'herta_catwalk',
      label: '龙门吊机维修廊',
    },
    {
      id: 'herta_data_deck',
      x: toFixed(1696),
      y: toFixed(144),
      width: toFixed(198),
      oneWay: true,
      kind: 'herta_holo_bridge',
      label: '奇物数据廊台',
    },
    {
      id: 'herta_observatory_top',
      x: toFixed(1840),
      y: toFixed(234),
      width: toFixed(220),
      oneWay: true,
      kind: 'herta_observatory',
      label: '星海观测穹顶台',
    },
  ],
  bouncePads: [
    {
      id: 'herta_grav_west',
      x: toFixed(692),
      y: toFixed(0),
      halfWidth: toFixed(22),
      launchVy: toFixed(14.8),
      kind: 'grav_pad',
      label: '西侧反重力跃迁垫',
    },
    {
      id: 'herta_grav_east',
      x: toFixed(1468),
      y: toFixed(0),
      halfWidth: toFixed(22),
      launchVy: toFixed(14.8),
      kind: 'grav_pad',
      label: '东侧反重力跃迁垫',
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
