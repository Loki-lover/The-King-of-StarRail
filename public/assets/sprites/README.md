# Character Sprite Sheets

将生成的 2D 像素角色图集（PNG 透明背景）按角色目录放置于此，例如：

```text
public/assets/sprites/
├── firefly/
│   ├── sheet.png           # 流萤常规姿态精灵表
│   ├── sheet_sam.png       # 流萤「完全燃烧·萨姆姿态」强化精灵表（可选）
│   └── portrait.png        # 头像/终结技立绘（可选）
└── danheng/
    └── sheet.png
```

随后在代码中通过 `renderer.sprites.registerManifest(...)` 注册裁切坐标与帧率即可自动生效，无需修改核心格斗引擎与联机代码。
