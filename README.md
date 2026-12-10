<div align="center">

# 🎵 Marble Music Studio

**丢进任意一首歌，30 秒生成零失误踩点的真物理弹珠音乐视频**

*Multi-style true-physics marble music video studio — from 2.5D hand-journal cascades to 3D baked dioramas & linear HDR optical stages.*

**简体中文** · [English](./README.en.md)

<p>
  <a href="#quick-start"><img src="https://img.shields.io/badge/⚡%2030%20秒快速上手-零%20Python%20直接玩-2563eb?style=for-the-badge" alt="30 秒快速上手" /></a>
  <a href="#gallery"><img src="https://img.shields.io/badge/🎨%20实机画廊-2.5D%20手账%20%2B%203D%20舞台-d97706?style=for-the-badge" alt="9 种实机风格画廊" /></a>
</p>

<p>
  <a href="https://github.com/cpsa3/marble-music-studio/actions/workflows/ci.yml"><img src="https://github.com/cpsa3/marble-music-studio/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
  <a href="./CHANGELOG.md"><img src="https://img.shields.io/badge/release-v1.0.0-0ea5e9.svg?style=flat-square" alt="Release v1.0.0" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-10b981.svg?style=flat-square" alt="License: MIT" /></a>
  <img src="https://img.shields.io/badge/Node.js-%3E%3D20-339933.svg?style=flat-square" alt="Node.js >= 20" />
  <img src="https://img.shields.io/badge/视觉引擎-9%20种风格（2.5D%20%2B%203D）-8b5cf6.svg?style=flat-square" alt="9 Visual Modes" />
  <img src="https://img.shields.io/badge/平台-macOS%20%7C%20Linux%20%7C%20Windows-475569.svg?style=flat-square" alt="Cross Platform" />
</p>

<p>
  <a href="#why">为什么做它</a> ·
  <a href="#gallery">实机画廊</a> ·
  <a href="#quick-start">30 秒上手</a> ·
  <a href="#cli">命令速查</a> ·
  <a href="#private-vault">私有版权曲库</a> ·
  <a href="#architecture">技术架构</a>
</p>

</div>

<div align="center">
  <img src="./docs/assets/demo-hero.webp" alt="Marble Music Studio 三大王牌风格实机动态联播：M1 2.5D 竖屏手账、S7 暗夜水晶玻璃长廊、S5 江南雨荷水池" width="800" />
  <br />
  <sub>🎬 <b>100% 引擎实机渲染动图</b> — 左：<code>M1</code> 2.5D 竖屏手账贴纸 · 中：<code>S7</code> 暗夜水晶玻璃碎裂长廊 · 右：<code>S5</code> 江南雨荷暗镜水池</sub>
</div>

---

<a id="why"></a>

## 为什么做它？

市面上的音乐可视化工具大多只是让粒子随音量“瞎闪”，而手工用 Blender / AE 制作严丝合缝的音乐弹珠动画往往耗时数天。**Marble Music Studio** 将**逆向牛顿物理求解**、**2.5D 手账排版美学**与 **3D 实景光学渲染**融为一体，让创作者只需拖入一首歌，即可实时预览并导出 60fps 影院级成片。

> [!IMPORTANT]
> **核心理念：先有音符，再逆推物理世界** — 引擎不是把球丢进去碰运气，而是先解析每个音符与歌词的毫秒级时间点，再用牛顿力学**逆向反推出唯一精准的抛物线轨迹、撞击块角度与运镜曲线**，并通过自动化放行门禁保证 0 叠字、0 穿模、0 出画。

| 传统痛点 | 常见问题 | Marble Music Studio 的解法 |
| :--- | :--- | :--- |
| **踩点靠猜，画面脱节** | 音频频谱仪单调，常规物理引擎弹跳越跑越偏 | **逆向牛顿物理求解器（`M1`～`M6`）**：逐音符反推轨道与落点，15 项自动化构图/踩点门禁兜底 |
| **风格单一，审美疲劳** | 只有纯平面或只有廉价赛博线条，换歌不换景 | **9 种风格实时切换（2.5D 手账 ＋ 3D 实景）**：涵盖竖屏手账贴纸、16:9 横卷到 Cycles 2K 影箱/水境/星盘/水晶长廊，按歌曲意境自动推荐 Top-3 |
| **开源易踩版权红线** | 仓库夹带商业音频不敢公开，或开源后没法做自己的歌 | **免版权示范曲 ＋ 私有作品库解耦**：开箱内置 3 首 100% 免版权示范曲；个人/版权歌曲放仓外 `Private Vault`，零污染 Git |

---

<a id="gallery"></a>

## 实机视觉画廊（2.5D 手账 ＋ 3D 风格宇宙）

所有画面均由引擎 **100% 实机渲染，零后期剪辑**（下方三大王牌风格均为无声动态实机预览；公开仓库默认内置 3 首免版权示范曲，支持挂载本地私有曲库导入任意歌曲）：

<table>
  <tr>
    <td align="center" width="33.3%">
      <img src="./docs/assets/demo-style-journal.webp" alt="M1 2.5D 竖屏手账留白流动图" /><br />
      <sub><b>M1 · 2.5D 竖屏手账留白流</b><br /><code>vertical-cascade</code>（9:16）· 5 套手账主题、白边模切贴纸、荧光笔逐字卡拉 OK</sub>
    </td>
    <td align="center" width="33.3%">
      <img src="./docs/assets/demo-style-crystal.webp" alt="S7 暗夜水晶玻璃碎裂长廊动图" /><br />
      <sub><b>M6 · S7 暗夜水晶玻璃长廊</b><br /><code>cyber-pulse-highway</code> · Three.js 线性 HDR 碎晶色散 ＋ 湿黑曜石 SSR 倒影 ＋ 高潮幕墙撞碎</sub>
    </td>
    <td align="center" width="33.3%">
      <img src="./docs/assets/demo-style-lotus.webp" alt="S5 江南雨荷暗镜水池动图" /><br />
      <sub><b>M4 · S5 江南雨荷暗镜水池</b><br /><code>rain-lotus-mirror</code> · Cycles 2K 双态实景荷塘 ＋ 金灯曼陀罗光轨 ＋ 实时水波焦散</sub>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td align="center" width="36%">
      <img src="./docs/assets/gallery-s8-astrolabe.webp" alt="S8 机械浑天仪" height="360" /><br />
      <sub><b>M4 · S8 机械浑天仪实景台</b><br /><code>orbital-astrolabe</code> · Cycles 18K 黄铜三环星盘 ＋ 和弦几何光轨</sub>
    </td>
    <td align="center" width="64%">
      <img src="./docs/assets/gallery-m2-scroll.webp" alt="M2 16:9 横向手账长卷" height="360" /><br />
      <sub><b>M2 · 16:9 横向手账长卷</b><br /><code>horizontal-runner</code> · 适合 B 站 / YouTube 横屏的视差山水手账卷轴与 HUD 字幕</sub>
    </td>
  </tr>
</table>

<br />

<div align="center">
  <img src="./docs/assets/studio-workspace.webp" alt="Marble Music Studio 中文浏览器交互工作台实拍" width="860" />
  <br />
  <sub>🖥️ <b>浏览器实时交互工作台（零 Python 启动）</b> — 支持内置示范曲一键试播、拖拽任意本地 MP3/WAV/MIDI/LRC 纯本地解析、AI 自动推荐 Top-3 风格与实时切换 9 种引擎</sub>
</div>

<details>
<summary><b>📋 展开查看：全部 6 大舞台模版（M1～M6）与 3 首内置免版权示范曲明细</b></summary>

<br />

#### 6 大成熟舞台模版（9 种实时可切换视觉模式）

| 模版 | 舞台原型 | 已实现风格 / 模式 | 画面比例 | 工艺代际 |
| :---: | :--- | :--- | :---: | :--- |
| **M1** | **竖落手账留白流** | `vertical-cascade`（内置 5 套手账贴纸配色主题） | `9:16` | `graphic-25d`（`15/15` 门禁） |
| **M2** | **横卷时间轴长卷** | `horizontal-runner`（视差长卷 ＋ HUD 卡拉 OK） | `16:9` | `graphic-25d`（`14/14` 门禁） |
| **M3** | **阶梯立面剧场 / 影箱** | `paper-diorama`（S4）· `luminous-glass`（S2）· `ink-musicbox`（S1） | `9:16` | `cycles-baked` / `procedural-v7` |
| **M4** | **俯视圆台水境 / 星盘** | `rain-lotus-mirror`（S5）· `orbital-astrolabe`（S8） | `9:16` | `cycles-baked` |
| **M5** | **开放式 3D 云海漫游** | `coaster-3d`（S3 真 XYZ 无人机追焦 ＋ 高潮穿越门） | `9:16` | `procedural-v7` |
| **M6** | **封闭式高速水晶长廊** | `cyber-pulse-highway`（S7 线性 HDR ＋ SSR ＋ 7× 快门模糊） | `9:16` | `cinema-optical` |

#### 3 首内置 100% 免版权示范曲（`demos/`）

| Slug | 曲名 | 编曲与歌词来源 | 默认主题 | 开源协议 |
| :--- | :--- | :--- | :--- | :--- |
| `summer-breeze` | Summer Breeze | 原创吉他＋卡林巴＋原创歌词（60s） | `botanical-summer` | CC0-1.0 / MIT |
| `shuidiaogetou` | 水调歌头 | 原创五声古筝＋苏轼（1076）公版词作（62s） | `ink-porcelain` | CC0-1.0 / Public Domain |
| `nocturne-etude` | Moonlit Etude | 原创 F 小调钢琴练习曲、纯器乐（70s） | `moonlit-nocturne` | CC0-1.0 / MIT |

*(全部 3 首示范曲均可通过 `python3 pipeline/generate_demos.py` 确定性复现。)*

</details>

---

<a id="quick-start"></a>

## 30 秒极速上手

> **前置环境**：只需 **Node.js ≥ 20**（macOS / Linux / Windows 全兼容，**核心试玩与出片零 Python 依赖**）。

### 路径 A · 浏览器实时试玩（推荐第一步，30 秒看效果）

```bash
git clone https://github.com/cpsa3/marble-music-studio.git
cd marble-music-studio
npm install
npm run dev
# 浏览器打开 http://127.0.0.1:8765/web/
```

打开工作台后，即可直接播放 3 首内置示范曲、一键切换 9 种 2.5D/3D 风格，或**把电脑上任意 `.mp3 / .wav / .mid / .lrc` 拖进右侧上传区**（100% 本地浏览器解析，绝不上传服务器）。

### 路径 B · 任意本地歌曲一条命令出片（零手动配置）

无需修改任何配置文件，直接把任意本地音频或 MIDI 丢给统一 CLI：

```bash
# 1) 在浏览器直接预览你的本地歌曲 + 歌词
npm run studio -- preview ./我的歌.mp3 --lrc ./我的歌.lrc --open

# 2) 自动分析声学特征，推荐 Top-3 最佳风格与 45 秒高潮片段
npm run studio -- recommend ./我的歌.mp3 --lrc ./我的歌.lrc

# 3) 一条命令渲染 60fps 1080p BT.709 成片（自动匹配风格与高潮）
npm run studio -- render ./我的歌.mp3 --lrc ./我的歌.lrc \
  --style auto --aspect 9:16 --clip 45 --out ./output.mp4
```

<a id="private-vault"></a>

### 路径 C · 私有版权作品库（安全制作个人/商业歌曲）

如果你要长期制作带有版权的歌曲、沉淀单曲专属逐句分镜 `theme.json`，建议把歌曲严格存放在开源仓库**外部**的独立目录（Private Creator Vault），做到**开源引擎升级与个人创作彻底解耦**：

```bash
# 1) 在开源仓外部创建并自动关联私有作品库（写入被 .gitignore 忽略的 .env.local）
npm run studio -- init ../marble-private-vault --link

# 2) 一键导入本地音频/MIDI（＋可选 LRC），零 Python 即刻生成谱面
npm run studio -- import ./我的歌.mp3 --lrc ./我的歌.lrc

# 3) 按 slug 预览、门禁检查或直接渲染（成片自动输出到私有库 output/，开源仓 0 污染）
npm run studio -- vault
npm run studio -- preview my-song
npm run studio -- render my-song --style auto --auto-clip
```

详细目录协议与单曲 `theme.json` 覆盖语法见 **[私有作品库使用指南](./docs/PRIVATE_VAULT_GUIDE.md)**。

---

<a id="cli"></a>

## 高频命令速查表

| 你想做什么 | 直接运行这条命令 |
| :--- | :--- |
| **一键诊断本机环境**（Node / FFmpeg / Chrome / Python / Vault） | `npm run studio -- doctor` |
| **查看全部内置风格 ID 与模式** | `npm run studio -- styles` |
| **快速生成 8 帧 4×2 画面抽检拼图**（约 10 秒验构图） | `npm run studio -- shots summer-breeze --style paper-diorama` |
| **运行 15 项物理踩点与 0 叠字门禁检查** | `npm run studio -- audit summer-breeze --mode vertical-cascade` |
| **极速渲染 6 秒示范曲 60fps 试片** | `npm run studio -- render summer-breeze --style paper-diorama --start 15 --duration 6 --no-covers --out /tmp/demo_6s.mp4` |
| **生成抖音 9:16 / 小红书 3:4 / B 站 16:9 三平台封面**（需 Tier 1） | `npm run studio -- covers /tmp/demo_6s.mp4 --song summer-breeze` |
| **打包纯静态 GitHub Pages 站点**（约 11.8 MB，零 `node_modules`） | `npm run build:pages` |
| **运行全套自动化回归测试**（物理/安全/多语种/CLI/Pages） | `npm test` |

---

<a id="architecture"></a>

## 工程架构与进阶指南

<details>
<summary><b>🏗️ 系统架构与 15 项自动化放行门禁（点击展开）</b></summary>

<br />

```mermaid
flowchart TD
  subgraph S1["1 · 输入与声学解析（零 Python / 可选 AI 对齐）"]
    direction LR
    IN["本地音频 / MIDI / LRC<br/>（内置示范曲或私有作品库）"] --> ANA["声学起音分析 ＋ 多语种分词<br/>（中 / 英 / 日 / 韩 / 欧文）"]
    ANA --> REC["声学 DNA 风格推荐 ＋<br/>45s 黄金高潮窗口检测"]
  end

  subgraph S2["2 · 逆向物理编舞与质量门禁"]
    direction LR
    SOL["6 大正交牛顿物理求解器<br/>（M1～M6）"] --> GATE["15 项自动化放行门禁<br/>（踩点精度 / 边界 / 0 叠字）"]
  end

  subgraph S3["3 · 渲染引擎与双端交付"]
    direction LR
    REN["9 种视觉引擎<br/>（2.5D 手账 ＋ Three.js 3D / Cycles 2K）"] --> WEB["浏览器实时工作台<br/>（本地与 GitHub Pages）"]
    REN --> VID["60fps 1080p BT.709 成片 ＋<br/>可选物理拟音与三平台封面"]
  end

  S1 --> S2 --> S3
```

</details>

<details>
<summary><b>🐍 可选 Python 依赖分层（Core vs. AI）与跨平台 GPU 加速</b></summary>

<br />

| 层级 | 安装方式 | 体积 | 解锁能力 |
| :--- | :--- | :---: | :--- |
| **Tier 0 · 零 Python** | `npm install` | 约 150 MB | 完整 Web 工作台、GitHub Pages、`preview` / `recommend` / `audit` / `import` / `render` |
| **Tier 1 · Python Core** | `pip install -r pipeline/requirements-core.txt` | 约 100 MB（无 PyTorch） | 物理碰撞拟音合成（`synth_foley.py`）、三平台 PIL 封面生成（`generate_covers.py`）、示范曲复现 |
| **Tier 2 · Python AI** | `pip install -r pipeline/requirements-ai.txt` ＋ `npm run setup:sofa` | 约 3 GB（CUDA / MPS / CPU） | Demucs 4 轨人声分离 ＋ SOFA 歌声逐字强制对齐（`npm run studio -- align`） |

- **全平台硬件自动探测**：PyTorch 自动按 `CUDA -> Apple MPS -> CPU` 降级；Blender Cycles 烘焙自动按 `OptiX -> CUDA -> HIP -> Metal -> oneAPI -> CPU` 降级（可通过 `CYCLES_BACKEND=AUTO` 指定）。

</details>

<details>
<summary><b>☁️ 一键部署纯静态在线试玩版到 GitHub Pages</b></summary>

<br />

仓库自带零打包器静态构建脚本（`pipeline/build_pages.mjs`）与部署工作流（`.github/workflows/pages.yml`）：

1. Fork 或推送本仓库至你的 GitHub。
2. 打开 **Settings -> Pages -> Build and deployment -> Source**，选择 **GitHub Actions**。
3. 推送至 `main` 或在 **Actions -> Deploy Live Web Studio to GitHub Pages** 手动触发一次，即可获得纯静态在线试玩页面（自动裁剪 Three.js 运行时与 Draco WASM，无 `node_modules`，原生兼容子路径）。

</details>

<details>
<summary><b>🧭 项目边界（Non-Goals）与开放契约适配</b></summary>

<br />

- **Non-Goals**：不做通用多轨非线性视频剪辑器（NLE）；不做多租户云端渲染 SaaS；绝不在公开仓夹带任何商业版权音轨、歌词或专有权重；核心主干不做逐帧离线 Cycles 路径追踪视频渲染（Cycles 严格用于 3 分钟级静态/双态舞台预烘焙，60fps 渲染统一走 Three.js 光学管线）。
- **开放导演契约适配**：如需对接外部自动化分镜与 LookDev 编排工具，请参阅 **[开放契约适配指南](./docs/ENGINE_ADAPTER.md)** 与 `.mv-studio.yaml`。

</details>

---

## 社区治理、安全与开源协议

- **参与贡献**：欢迎提交新主题贴纸、新舞台渲染器或多语种分词优化，请参阅 [CONTRIBUTING.md](./CONTRIBUTING.md) 与 [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md)。
- **安全政策**：本地服务器默认仅监听 `127.0.0.1` 并内置穿越/点文件/符号链接拦截，漏洞请按 [SECURITY.md](./SECURITY.md) 私密上报。
- **更新日志**：查看 [CHANGELOG.md](./CHANGELOG.md)。
- **开源协议**：
  - **源代码（`bin/`、`engine/`、`pipeline/`、`web/`、`docs/`）**：[MIT License](./LICENSE)
  - **预烘焙 3D 资产（`assets/baked/`）**：CC-BY-4.0
  - **内置免版权示范曲（`demos/`）**：CC0-1.0 / Public Domain
  - **第三方声明**：[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)
