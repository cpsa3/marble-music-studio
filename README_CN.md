[English](./README.md) | [简体中文](./README_CN.md)

# Marble Music Studio（弹珠音乐视频工作室）

**多风格真物理弹珠音乐视频工作室** —— 涵盖 **2.5D 竖屏手账留白流 / 16:9 横向长卷（`M1`～`M2`，内置 5 套贴纸配色主题）** 到 **7 套沉浸式 3D 舞台（`M3`～`M6`：Blender Cycles 2K 双态预烘焙纸雕影箱/雨荷水境/机械浑天仪 ＋ Three.js `0.187` 线性 HDR 电影光学长廊）**，共 **9 种实时可切换视觉引擎**，配备 **15 项自动化构图/踩点放行门禁** 与 **60fps `48kHz BT.709` 确定性离线渲染**，核心采用零构建同构 ESM 架构。

> **开箱即用、100% 零版权风险**：仓库内置 3 首免版权/公版示范曲（`demos/`）开箱可播；同时原生支持 **私有创作作品库（Private Creator Vault，`MARBLE_VAULT_DIR`）** 彻底解耦，让你在本地自由制作个人或版权歌曲视频而绝不污染开源仓库。

---

## 系统架构总览

```mermaid
flowchart LR
  IN["本地音频 / MIDI / LRC<br/>（内置示范曲或私有作品库）"] --> ANA["声学起音分析与多语种分词<br/>（中/英/日/韩/欧文）"]
  ANA --> REC["声学 DNA 风格推荐与<br/>黄金高潮窗口检测"]
  ANA --> SOL["6 大正交牛顿逆向物理求解器<br/>（M1～M6）"]
  REC --> SOL
  SOL --> GATE["15 项自动化放行门禁<br/>（踩点 / 边界 / 0 叠字）"]
  GATE --> REN["2.5D 平面手账 + Three.js<br/>3D / Cycles 2K 双态烘焙舞台"]
  REN --> WEB["浏览器实时交互工作台<br/>（本地预览与 GitHub Pages）"]
  REN --> VID["60fps 1080p BT.709 MP4 +<br/>可选物理拟音与三平台封面"]
```

---

## 6 大成熟舞台模版（`M1`～`M6`）

| 模版 | 舞台原型 | 代表风格 / 模式 | 工艺代际 |
| :---: | :--- | :--- | :--- |
| **M1** | **竖落手账留白流** | `vertical-cascade`（9:16 24° 棚拍斜视、3D 雕塑道具、模切贴纸、路径嵌字卡拉 OK） | `graphic-25d`（`15/15` 门禁） |
| **M2** | **横卷时间轴长卷** | `horizontal-runner`（16:9 横卷视差手账、HUD 卡拉 OK） | `graphic-25d`（`14/14` 门禁） |
| **M3** | **阶梯立面剧场 / 影箱机关** | `paper-diorama`（S4 Cycles 胡桃木影箱）· `luminous-glass`（S2）· `ink-musicbox`（S1） | `cycles-baked` / `procedural-v7` |
| **M4** | **俯视圆台星盘 / 水境** | `rain-lotus-mirror`（S5 Cycles 江南雨荷＋实时 GPU 焦散）· `orbital-astrolabe`（S8 Cycles 黄铜星盘） | `cycles-baked` |
| **M5** | **开放式 3D 云海漫游** | `coaster-3d`（S3 真 XYZ 无人机追焦＋高潮穿越门） | `procedural-v7` |
| **M6** | **封闭式高速碎晶长廊** | `cyber-pulse-highway`（S7 玻璃色散＋选择性 SSR＋7× 线性 HDR 快门模糊） | `cinema-optical` |

---

## 30 秒极速上手（Web 工作台零 Python 依赖）

环境要求：**Node.js >= 20**（支持 macOS / Linux / Windows）。

```bash
git clone https://github.com/cpsa3/marble-music-studio.git
cd marble-music-studio
npm install
npm run dev
# 浏览器打开 http://127.0.0.1:8765/web/
```

打开工作台后，即可直接试播 3 首内置免版权示范曲（`Summer Breeze`、《水调歌头》、`Moonlit Etude`），实时切换全部 9 种视觉风格（从 `M1`～`M2` 经典 2.5D 竖屏手账/横向长卷到 `M3`～`M6` 3D 实景舞台），或**直接将任意本地 `.mp3 / .wav / .mid / .lrc` 文件拖入工作台上传区**（100% 本地浏览器解析，不上传任何文件）。

---

## 内置 100% 免版权示范曲（`demos/`）

| Slug | 曲名 | 类型 | 主题 | 协议 |
| :--- | :--- | :--- | :--- | :--- |
| `summer-breeze` | Summer Breeze | 原创原声吉他＋卡林巴＋原创英文歌词（60s） | `botanical-summer` | CC0-1.0 / MIT |
| `shuidiaogetou` | 水调歌头 | 原创五声古筝＋苏轼（1076）公版词作（62s） | `ink-porcelain` | CC0-1.0 / Public Domain |
| `nocturne-etude` | Moonlit Etude | 原创 F 小调钢琴练习曲、纯器乐（70s） | `moonlit-nocturne` | CC0-1.0 / MIT |

全部 3 首示范曲均可通过 `python3 pipeline/generate_demos.py` 确定性复现。

---

## 统一单命令 CLI（`npm run studio --`）

直接传入**任意本地 `.mp3 / .wav / .flac / .ogg / .m4a / .mid`（＋可选 `.lrc`）**——无需手改 `songs/index.json`、零仓库污染、零 Python 依赖：

```bash
# 一键诊断本机环境（Node、FFmpeg、Chrome、可选 Python Core/AI、Vault 状态）
npm run studio -- doctor

# 查看所有内置风格包（S1～S8）与舞台模式
npm run studio -- styles

# 直接在浏览器工作台预览任意本地歌曲 + LRC
npm run studio -- preview ./my-song.mp3 --lrc ./my-song.lrc --open

# 自动推荐 Top-3 风格与 45s 黄金高潮窗口
npm run studio -- recommend ./my-song.mp3 --lrc ./my-song.lrc

# 运行 15 项物理踩点与排版放行门禁
npm run studio -- audit summer-breeze --mode vertical-cascade
npm run studio -- audit ./my-song.mp3 --lrc ./my-song.lrc --style auto

# 一条命令直接渲染 60fps 1080p BT.709 成片
npm run studio -- render ./my-song.mp3 --lrc ./my-song.lrc --style auto --aspect 9:16 --clip 45 --out ./my-marble.mp4

# 抓取关键帧诊断拼图或生成三平台封面（抖音 9:16 / 小红书 3:4 / B 站 16:9）
npm run studio -- shots summer-breeze --style paper-diorama
npm run studio -- covers ./my-marble.mp4 --song summer-breeze
```

运行全套自动化回归与放行门禁测试（物理/构图门禁、HTTP 安全守卫、多语种分词、CLI 与静态 Pages 打包）：

```bash
npm test
```

---

## 一键部署在线 Web Studio 到 GitHub Pages

本项目自带**零打包器静态构建脚本**（`pipeline/build_pages.mjs`）与开箱即用的部署工作流（`.github/workflows/pages.yml`）：

```bash
# 构建自包含静态站点至 ./dist（约 11.8 MB、零 node_modules、原生兼容子路径）
npm run build:pages
```

在 GitHub 上发布属于你的在线试玩页面只需 3 步：
1. 将仓库推送至 GitHub。
2. 打开 **Settings -> Pages -> Build and deployment -> Source**，选择 **GitHub Actions**。
3. 推送到 `main` 分支或手动触发 **Deploy Live Web Studio to GitHub Pages** 工作流。

打包器会自动递归追踪 Three.js 核心运行时、用到的 `three/addons/*` 模块与 Draco WASM 解码器至 `vendor/three/`，预生成静态 `api/catalog.json` 并写入 `.nojekyll`，无论部署在根域名还是项目子路径（`https://<user>.github.io/<repo>/`）均零 404 运行。

---

## 私有作品库（Private Creator Vault：安全制作个人/版权歌曲）

将你自己的版权音频、歌词及单曲声明式 `theme.json` 覆盖严格存放在开源仓库**外部**：

```bash
# 1. 在开源仓外部初始化并关联私有作品库
npm run studio -- init ../marble-private-vault --link

# 2. 导入任意本地 MP3/WAV/FLAC/MIDI（＋可选 LRC），零 Python 即刻生成谱面
npm run studio -- import ./my-song.mp3 --lrc ./my-song.lrc

# 3. 直接按 slug 预览、门禁审计或渲染出片
npm run studio -- vault
npm run studio -- preview my-song
npm run studio -- render my-song --style auto --auto-clip
```

- 完整私有库规范与 `theme.json` 覆盖协议：**[docs/PRIVATE_VAULT_GUIDE.md](./docs/PRIVATE_VAULT_GUIDE.md)**
- 可选 AI 导演套件契约对接（`.mv-studio.yaml`）：**[docs/ENGINE_ADAPTER.md](./docs/ENGINE_ADAPTER.md)**

---

## 可选 Python 依赖分层（Core vs. AI）

| 层级 | 安装方式 | 体积 | 解锁能力 |
| :--- | :--- | :---: | :--- |
| **Tier 0 · 零 Python** | `npm install` | ~150 MB | 完整 Web Studio、GitHub Pages、CLI `preview`/`recommend`/`audit`/`import`/`render` |
| **Tier 1 · Python Core** | `pip install -r pipeline/requirements-core.txt` | ~100 MB（无 PyTorch） | 物理碰撞拟音合成（`synth_foley.py`）、三平台 PIL 封面生成（`generate_covers.py`）、示范曲复现（`generate_demos.py`） |
| **Tier 2 · Python AI** | `pip install -r pipeline/requirements-ai.txt` + `npm run setup:sofa` | ~3 GB（CUDA / MPS / CPU） | Demucs 4 轨分轨 ＋ SOFA 人声逐字对齐（`npm run studio -- align`） |

GPU 加速全自动跨平台探测：PyTorch 自动按 **CUDA -> Apple MPS -> CPU** 降级；Blender Cycles 烘焙自动按 **OptiX -> CUDA -> HIP -> Metal -> oneAPI -> CPU** 降级（可通过 `CYCLES_BACKEND=AUTO` 指定）。

---

## Non-Goals（项目范围护栏）

为保持架构轻盈、高质量与长期可维护性，本项目明确**不做**以下方向：
- 不做通用多轨非线性视频剪辑器（NLE）。
- 不做多租户云端渲染 SaaS 后端服务。
- 绝不在公开仓库中夹带任何商业版权音轨、歌词或专有模型权重。
- 不在核心主干维护逐帧离线 Cycles 路径追踪视频渲染管线（Cycles 严格用于 3 分钟级静态/双态舞台预烘焙，实时与成片渲染统一走 60fps Three.js 光学管线）。

---

## 社区治理、安全与开源协议

- **参与贡献**：请参阅 [CONTRIBUTING.md](./CONTRIBUTING.md) 与 [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md)。
- **安全政策**：请参阅 [SECURITY.md](./SECURITY.md)（含本地服务器隔离守卫与私密漏洞上报指引）。
- **版本记录**：请参阅 [CHANGELOG.md](./CHANGELOG.md)。
- **开源协议**：
  - **源代码**：[MIT License](./LICENSE)
  - **预烘焙 3D 资产（`assets/baked/`）**：CC-BY-4.0
  - **内置免版权示范曲（`demos/`）**：CC0-1.0 / Public Domain
  - **第三方声明**：[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)
