# The King of StarRail — Architecture & Asset Pipeline

本项目采用 **TypeScript + Vite + HTML5 Canvas** 构建，底层围绕 **确定性 60 FPS 模拟 + GGPO 风格 Rollback Netcode（回滚联机）+ 数据驱动像素美术管线** 设计，确保从单机本地双人无缝扩展到低延迟网页联机与多角色扩展。

---

## 1. 分层架构（Simulation vs Presentation 严格隔离）

```text
src/
├── engine/                 # 纯 Headless 确定性模拟层（零 DOM / 零 Canvas / 零 Math.random）
│   ├── math/               # 定点数算术 (SCALE=1000) + AABB + Xorshift32 确定性随机数
│   ├── types/              # 16-bit InputBitmask, FighterDef, GameState, NetPacket
│   ├── core/               # 60 FPS stepSimulation, 碰撞框投影, 输入缓冲, FNV-1a 状态校验
│   ├── netcode/            # RollbackEngine (快照环形缓冲/预测/回滚重演), Transport, Replay
│   └── ai/                 # 纯函数确定性 CPU 控制器（可录屏回放）
├── game/                   # 角色数据与对局会话层
│   ├── data/               # 角色帧表与数值定义 (firefly.ts, danheng.ts, roster.ts)
│   └── session/            # 固定步长 Accumulator + RollbackEngine 桥接
├── render/                 # 浏览器表现层（只读 GameState，绝不修改核心状态）
│   ├── spriteRegistry.ts   # 数据驱动 PNG 精灵表加载器（无缝接入 Nano Banana 美术）
│   ├── proceduralSprites.ts# 程序化像素 Q 版兜底渲染器（在导入正式图集前直接可玩）
│   ├── stageRenderer.ts    # 星穹列车 / 匹诺康尼像素场景
│   ├── hudRenderer.ts      # 血条 / 韧性条 / 战技点 / 终结技 / Super Flash 特写 UI
│   ├── vfx.ts              # 打击火花 / 弱点击破碎裂 / 萨姆余烬 / 飘字特效
│   └── debugOverlay.ts     # F1 判定框、帧差、哈希与回滚监控面板
├── input/                  # 物理键码 (KeyboardEvent.code，免疫中文输入法) + Gamepad API
└── audio/                  # 零资源 Web Audio 复古像素音效合成器
```

---

## 2. 联机回滚（Rollback Netcode）就绪保证

1. **纯整数定点数物理 (`src/engine/math/fixed.ts`)**：
   - 所有世界坐标、速度、重力、击退、判定框均采用 `SCALE = 1000` 的整数定点运算（`Math.trunc` 截断），彻底消除不同 CPU / 浏览器浮点精度差异。
2. **纯数据可序列化状态 (`GameState`)**：
   - 状态树不含闭包、类实例或 DOM 引用；`inputHistory`（用于连段缓存与双击冲刺判定）和 `rngState` 均内嵌于 `GameState` 内部，确保快照回滚 100% 精准复原。
3. **GGPO 核心循环 (`RollbackEngine`)**：
   - 每帧保存 `cloneGameState` 快照并计算 32-bit **FNV-1a Checksum (`hashGameState`)**。
   - 收到远端延迟输入且与本地预测不一致时，回滚至最早误预测帧，静默重演（自动屏蔽重复的音效/VFX 事件）直至当前帧。
   - 内置 `MockLatencyTransportPair`（工具栏「回滚模拟」按钮与单元测试共用）和 `WebRTCDataChannelTransport` 适配器接口。
4. **后续接入线上联机的最小步骤**：
   - 搭建轻量 WebSocket / Cloudflare Workers 信令服务交换 WebRTC SDP/ICE；
   - 建立 `{ ordered: false, maxRetransmits: 0 }` 的 `RTCDataChannel`；
   - 将 channel 传入 `new WebRTCDataChannelTransport(dc)` 并交给 `new RollbackEngine(initialState, FIGHTER_ROSTER, { localPlayer, transport })` 即可开战，核心战斗逻辑零改动。

---

## 3. 星穹铁道特色格斗系统

| 机制 | 设计说明 |
| :--- | :--- |
| **普攻连段与战技点 (SP)** | 初始 3 点、上限 5 点；普攻一 (`light_1`) 可取消接普攻二 (`light_2`) / 重击 / 战技，命中或被防御均可回复 `+1 SP`。 |
| **战技 (Skill)** | 消耗 `1 SP`，高削韧与强力位移/飞行道具（如流萤「飞火流萤」旋风突进、丹恒「长风」风刃波）。 |
| **韧性条与弱点击破 (Weakness Break)** | 命中与防御均会削减韧性；韧性归零触发 **WEAKNESS BREAK** —— 破防强顿帧、附加击破爆发伤害、长硬直浮空连段窗口，恢复后韧性回满。 |
| **终结技与强化姿态 (Ultimate / Install)** | 攻防积攒 100% 终结技能量，释放触发全屏 **Super Flash** 时停特写；支持瞬发大招（丹恒）与持续强化形态（流萤「完全燃烧·萨姆姿态」，10 秒火伤与削韧加成）。 |

---

## 4. Nano Banana 像素角色图集与跃层舞台管线

项目内置自动化像素图集切片脚本 `scripts/process_sprites.py`（Python + Pillow）：
1. 基于 `参考图.png` 的画风与 2.5 头身比例，使用 Nano Banana 生成 `4×3`（12 动作）纯品红底（`#FF00FF`）高精像素图集与 `1:1` 像素头像。
2. 运行 `python scripts/process_sprites.py` 自动执行：边界洪泛抠图 + 内部封闭品红清理 + 双轮抗紫边去溢色 + 行列山谷分缝（防长剑气/长枪跨格裁切）+ 基于靴子底部质心的脚底锚点锁定，输出统一 `160×160` 透明 PNG 图集与 `manifest.json` 到 `public/assets/sprites/<fighterId>/`。
3. 舞台背景统一导出为 `720×405`（16:9 整数比例，支持 `640×360` 视口平滑横向与纵向运镜），并在 `src/game/data/stages.ts` 中配置与画面跃层完全像素对齐的 `platforms[]` 单向碰撞面（开启 `F1` 可见绿色虚线碰撞校准线）。

### 标准动作 Key（与 `参考图.png` 对应）
- **基础移动**：`idle`, `walk_f`, `walk_b`, `dash_f`, `dash_b`, `jump_squat`, `airborne`, `crouch`
- **战斗攻击**：`light_1`（普攻一）, `light_2`（普攻二）, `heavy`（重击）, `air_attack`（空中击）
- **技能大招**：`skill`（战技）, `ultimate`（终结技 / 变身）
- **防御受击**：`guard`, `blockstun`, `hitstun`, `weakness_broken`, `knockdown`, `ko`, `victory`
