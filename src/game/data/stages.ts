import { STAGE_HEIGHT, STAGE_WIDTH } from '@engine/core/constants';
import { toFixed } from '@engine/math/fixed';
import type { StageDef } from '@engine/types/stage';

/**
 * 3x Panoramic Multi-Terrain Stage Definitions (2160×520 world units):
 * Each stage features 3 distinct architectural zones (West / Central / East),
 * stepped plazas connected by smooth walkable staircases or hydraulic ramps,
 * 8 background-matched architectural structures (balconies, arches, marquees,
 * clocktower belfry, stacked cargo crates, gantry catwalks, holo-bridges, observatory decks),
 * and 2 interactive thematic bounce pads (Dream Bubbles / Anti-Grav Jump Pads).
 */
export const PENACONY_STAGE: StageDef = {
  id: 'penacony',
  name: '匹诺康尼 · 黄金的时刻',
  englishName: 'PENACONY · GOLDEN HOUR',
  subtitle: '3×全景梦境都会 · 钟楼广场 / 白日梦大道 / 盛会剧院回廊',
  backgroundUrl: './assets/stages/penacony_sky.png',
  width: STAGE_WIDTH,
  height: STAGE_HEIGHT,
  floorImageY: 468,
  platformStyle: 'penacony_gold',
  accentColor: '#fbbf24',
  secondaryColor: '#4ef2c8',
  zones: [
    {
      id: 'penacony_west',
      name: '西区 · 钟表广场高台',
      englishName: 'CLOCKTOWER PLAZA',
      minX: toFixed(0),
      maxX: toFixed(720),
    },
    {
      id: 'penacony_center',
      name: '中区 · 白日梦黄金大道',
      englishName: 'DREAM BOULEVARD',
      minX: toFixed(720),
      maxX: toFixed(1440),
    },
    {
      id: 'penacony_east',
      name: '东区 · 盛会剧院回廊',
      englishName: 'GRAND THEATER ARCADE',
      minX: toFixed(1440),
      maxX: STAGE_WIDTH,
    },
  ],
  groundProfile: [
    { x: toFixed(0), y: toFixed(44) },
    { x: toFixed(520), y: toFixed(44) }, // West Clocktower Marble Terrace (+44px)
    { x: toFixed(640), y: toFixed(0) }, // Grand Golden Marble Staircase down
    { x: toFixed(1520), y: toFixed(0) }, // Central Dream Boulevard Main Floor (y=0)
    { x: toFixed(1640), y: toFixed(48) }, // Red-Carpet Grand Staircase up
    { x: STAGE_WIDTH, y: toFixed(48) }, // East Grand Theater Hotel Terrace (+48px)
  ],
  platforms: [
    // Central Zone (index 0 sits cleanly over y=0 boulevard!)
    {
      id: 'penacony_center_left',
      x: toFixed(760),
      y: toFixed(96),
      width: toFixed(188),
      oneWay: true,
      kind: 'penacony_arch_bridge',
      label: '左黄金拱廊桥',
    },
    {
      id: 'penacony_center_right',
      x: toFixed(1212),
      y: toFixed(96),
      width: toFixed(188),
      oneWay: true,
      kind: 'penacony_arch_bridge',
      label: '右黄金拱廊桥',
    },
    {
      id: 'penacony_center_skyway',
      x: toFixed(964),
      y: toFixed(184),
      width: toFixed(232),
      oneWay: true,
      kind: 'penacony_skyway',
      label: '白日梦悬空天桥',
    },
    // West Zone (Clocktower Plaza, ground y=44)
    {
      id: 'penacony_west_balcony',
      x: toFixed(270),
      y: toFixed(136),
      width: toFixed(210),
      oneWay: true,
      kind: 'penacony_balcony',
      label: '钟表匠花窗露台',
    },
    {
      id: 'penacony_west_eave',
      x: toFixed(72),
      y: toFixed(152),
      width: toFixed(164),
      oneWay: true,
      kind: 'penacony_marquee',
      label: '古董街霓虹雨棚',
    },
    {
      id: 'penacony_west_belfry',
      x: toFixed(140),
      y: toFixed(234),
      width: toFixed(212),
      oneWay: true,
      kind: 'penacony_belfry',
      label: '黄金钟楼飞檐',
    },
    // East Zone (Grand Theater Arcade, ground y=48)
    {
      id: 'penacony_east_marquee',
      x: toFixed(1690),
      y: toFixed(140),
      width: toFixed(222),
      oneWay: true,
      kind: 'penacony_marquee',
      label: '盛会剧院灯牌雨棚',
    },
    {
      id: 'penacony_east_vip',
      x: toFixed(1848),
      y: toFixed(232),
      width: toFixed(214),
      oneWay: true,
      kind: 'penacony_balcony',
      label: '香槟顶层观景廊',
    },
  ],
  bouncePads: [
    {
      id: 'penacony_bubble_west',
      x: toFixed(700),
      y: toFixed(0),
      halfWidth: toFixed(22),
      launchVy: toFixed(14.6),
      kind: 'dream_bubble',
      label: '西侧忆质梦泡',
    },
    {
      id: 'penacony_bubble_east',
      x: toFixed(1460),
      y: toFixed(0),
      halfWidth: toFixed(22),
      launchVy: toFixed(14.6),
      kind: 'dream_bubble',
      label: '东侧忆质梦泡',
    },
  ],
};

export const HERTA_STAGE: StageDef = {
  id: 'herta',
  name: '黑塔空间站 · 星穹泊位',
  englishName: 'HERTA STATION · DOCKING BAY',
  subtitle: '3×全景轨道泊位 · 奇物装卸区 / 星穹列车主甲板 / 舰桥观测廊',
  backgroundUrl: './assets/stages/herta_sky.png',
  width: STAGE_WIDTH,
  height: STAGE_HEIGHT,
  floorImageY: 468,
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
    { x: toFixed(500), y: toFixed(42) }, // West Armored Cargo Deck (+42px)
    { x: toFixed(620), y: toFixed(0) }, // Hydraulic Hazard-Stripe Boarding Ramp down
    { x: toFixed(1540), y: toFixed(0) }, // Central Express Observation Deck (y=0)
    { x: toFixed(1660), y: toFixed(50) }, // Quantum Sloped Walkway up
    { x: STAGE_WIDTH, y: toFixed(50) }, // East Command Bridge Deck (+50px)
  ],
  platforms: [
    // Central Express Docking Deck (ground y=0)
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
    // West Cargo Loading Bay (ground y=42)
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
    // East Command Observatory (ground y=50)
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
