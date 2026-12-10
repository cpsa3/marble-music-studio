# Private Creator Vault Guide（私有版权曲库与单曲主题解耦指南）

为了保持开源主仓 **100% 零版权风险、零个人隐私污染**，同时让你在本地创作商业/私人版权歌曲时拥有完整的一等体验，Marble Music Studio 原生采用 **「开源引擎 × 私有作品库（Private Vault）」** 彻底解耦架构。

---

## 1. 推荐目录结构（位于开源仓库之外）

```text
your-workspace/
├── marble-music-studio/            # 公开开源引擎（只含免版权 demos/）
└── marble-private-vault/           # 你的私有作品库（本地存放或独立私有 Git 仓）
    ├── songs/
    │   ├── index.json              # 可选：私有曲库目录（不写也会自动扫描子目录）
    │   └── my-song/
    │       ├── song.json           # 曲目元数据、highlight、lineBreaks、coverHeroTime
    │       ├── theme.json          # 可选：单曲专属逐句分镜、配色与印章覆盖
    │       ├── audio.mp3           # 私有音轨（永不进入开源仓）
    │       ├── lyrics.lrc          # 可选：私有歌词
    │       ├── chart.json          # 可选：Demucs/SOFA 对齐谱面
    │       ├── melody.mid          # 可选：主旋律 MIDI
    │       └── production/         # 可选：外部导演契约包产出
    └── output/                     # 私有曲目的终版 MP4 与三平台封面自动落盘此处
```

---

## 2. 挂载与导入私有作品库的两种方式

### 方式 A：单命令初始化并自动导入（推荐）

```bash
# 1. 在开源仓外部创建并挂载私有作品库（自动写入 .env.local，已被 .gitignore 忽略）
npm run studio -- init ../marble-private-vault --link

# 2. 一键导入任意本地音频/MIDI（＋可选 .lrc），零 Python 即刻生成谱面与高潮推荐
npm run studio -- import ./my-song.mp3 --lrc ./my-song.lrc

# 3. 预览、门禁体检、出片
npm run studio -- vault
npm run studio -- preview my-song
npm run studio -- audit my-song --style auto
npm run studio -- render my-song --style auto --auto-clip
```

> 若无需入库、只想临时试跑单首本地音频，也可直接传入文件路径（自动在系统临时目录暂存并在结束后清理，零污染仓库）：
> ```bash
> npm run studio -- preview ./my-song.mp3 --lrc ./my-song.lrc
> npm run studio -- render ./my-song.mp3 --lrc ./my-song.lrc --style auto --clip 45 --out ./out.mp4
> ```

### 方式 B：手动配置 `.env.local` 或按次传入 `--vault`

```bash
cp .env.local.example .env.local
# 写入：MARBLE_VAULT_DIR=/absolute/path/to/marble-private-vault

# 或按次指定 --vault：
npm run studio -- preview --vault ../marble-private-vault
npm run studio -- audit my-song --vault ../marble-private-vault --mode vertical-cascade
npm run studio -- render my-song --vault ../marble-private-vault --clip --fps 60
```

---

## 3. 单曲 `theme.json` 声明式覆盖协议

不需要修改开源仓的 `engine/planner/themes.js`，只需在私有歌曲目录下放置 `theme.json`：

```json
{
  "extends": "moonlit-nocturne",
  "id": "my-custom-nocturne",
  "visualFamily": "nocturne",
  "sealChar": "夜",
  "endingSubtitle": "My Custom Subtitle",
  "cueRules": [
    {
      "key": "moon_scene",
      "matchPattern": "月光|moonlight",
      "shortLabel": "月光",
      "label": "意象 · 月光独奏",
      "bg": [219, 227, 241],
      "obstacleType": "moon",
      "ambient": "sparkles",
      "splash": "notes",
      "highlightColor": "#b2c5e8",
      "stickers": ["moonLantern", "keyboard", "whiteRose"],
      "heroStickers": ["moonLantern", "keyboard"],
      "palette": ["#f0d68e", "#e8c97a", "#f5dfa2"]
    }
  ]
}
```

此外，你还可以在 `song.json` 中声明以下可选单曲字段：
- `lineBreaks`: `[["上半句", "下半句"], ...]` — 精确控制长句双行排版，无需写进引擎代码；
- `coverHeroTime`: `5.2` 或 `{"clip": 5.2, "full": 69.1}` — 指定封面抓取秒数；
- `coverTheme` / `sealChar`: 指定三平台封面的色系与印章字。
