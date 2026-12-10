<div align="center">

# Marble Music Studio

**拖入一首歌，30 秒生成精准踩点的物理弹珠音乐视频（支持 2.5D 手账与 3D 舞台）**

**简体中文** · [English](./README.en.md)

<p>
  <a href="https://github.com/cpsa3/marble-music-studio/actions/workflows/ci.yml"><img src="https://github.com/cpsa3/marble-music-studio/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
  <a href="./CHANGELOG.md"><img src="https://img.shields.io/badge/release-v1.0.0-0ea5e9.svg?style=flat-square" alt="Release v1.0.0" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/License-MIT-10b981.svg?style=flat-square" alt="License: MIT" /></a>
</p>

<p>
  <a href="#demos">有声演示</a> ·
  <a href="#quick-start">快速开始</a> ·
  <a href="#gallery">更多舞台与工作台</a> ·
  <a href="#philosophy">设计理念</a> ·
  <a href="#architecture">系统架构</a> ·
  <a href="#private-vault">私有曲库</a> ·
  <a href="#cli">命令速查</a>
</p>

</div>

<table>
  <tr>
    <td align="center" width="33.3%">
      <img src="./docs/assets/demo-style-journal.webp" alt="2.5D 竖屏手账留白流动图" /><br />
      <sub><b>2.5D 竖屏手账留白流</b><br />9:16 竖屏 · 5 套配色、白边贴纸与逐字卡拉 OK</sub>
    </td>
    <td align="center" width="33.3%">
      <img src="./docs/assets/demo-style-crystal.webp" alt="暗夜水晶碎裂长廊动图" /><br />
      <sub><b>暗夜水晶碎裂长廊</b><br />Three.js 线性 HDR 碎晶色散、黑曜石倒影与幕墙撞碎</sub>
    </td>
    <td align="center" width="33.3%">
      <img src="./docs/assets/demo-style-lotus.webp" alt="江南雨荷暗镜水池动图" /><br />
      <sub><b>江南雨荷暗镜水池</b><br />Cycles 2K 双态实景荷塘、金灯和弦光轨与实时水波焦散</sub>
    </td>
  </tr>
</table>

<div align="center">
  <sub>以上三段动图均由引擎直出，未经后期剪辑</sub>
</div>

---

<a id="demos"></a>

## 有声实机演示（点击播放器右下角开启声音）

<details open name="marble-demos">
<summary><b>1 / 3 · 江南雨荷暗镜水池（45s 完整有声 · 默认展开）</b></summary>

https://github.com/user-attachments/assets/868e8a2b-1c1d-4706-bac2-aa14d1f294d3

</details>

<details name="marble-demos">
<summary><b>2 / 3 · 2.5D 竖屏手账留白流（40s 完整有声 · 点击切换）</b></summary>

https://github.com/user-attachments/assets/d50d98aa-be99-4d90-8d7d-46aab17a6636

</details>

<details name="marble-demos">
<summary><b>3 / 3 · 暗夜水晶碎裂长廊（45s 完整有声 · 点击切换）</b></summary>

https://github.com/user-attachments/assets/8c7b0349-8610-4c62-b9e0-5bd2ce65c143

</details>

<sub>注：以上三段有声视频仅作技术演示，音乐版权归原著作权人所有；本开源仓库本身仅内置 3 首免版权示范曲。</sub>

---

<a id="quick-start"></a>

## 快速开始

> **环境要求**：Node.js ≥ 20（支持 macOS / Linux / Windows；核心预览与 60fps 导出无需 Python）。

### 1. 浏览器实时工作台（推荐先试这个）

```bash
git clone https://github.com/cpsa3/marble-music-studio.git
cd marble-music-studio
npm install
npm run dev
# 浏览器打开 http://127.0.0.1:8765/web/
```

打开页面即可直接播放内置的 3 首免版权示范曲、实时切换 9 种渲染风格，也可以把本机任意 `.mp3 / .wav / .mid / .lrc` 拖进右侧上传区（纯本地浏览器解析，不上传任何文件）。

### 2. 命令行直接出片

```bash
# 按歌曲声学特征推荐最匹配的 3 种风格与 45 秒高潮区间
npm run studio -- recommend ./song.mp3 --lrc ./song.lrc

# 直接导出 60fps 1080p BT.709 成片
npm run studio -- render ./song.mp3 --lrc ./song.lrc \
  --style auto --aspect 9:16 --clip 45 --out ./output.mp4
```

---

<a id="gallery"></a>

## 更多舞台与工作台

除首屏 3 种竖屏风格外，引擎还内置俯视星盘、16:9 横屏长卷等舞台及零构建浏览器实时工作台：

<table>
  <tr>
    <td align="center" width="36%">
      <img src="./docs/assets/gallery-s8-astrolabe.webp" alt="机械浑天仪实景台" height="360" /><br />
      <sub><b>机械浑天仪实景台</b><br />Cycles 预烘焙黄铜三环星盘与和弦几何轨迹</sub>
    </td>
    <td align="center" width="64%">
      <img src="./docs/assets/gallery-m2-scroll.webp" alt="16:9 横向手账长卷" height="360" /><br />
      <sub><b>16:9 横向手账长卷</b><br />适配 B 站 / YouTube 横屏的视差卷轴与底部 HUD 歌词</sub>
    </td>
  </tr>
</table>

<br />

<div align="center">
  <img src="./docs/assets/studio-workspace.webp" alt="Marble Music Studio 浏览器实时工作台" width="860" />
  <br />
  <sub>浏览器实时工作台 — 支持内置示范曲试播、本地音轨拖拽解析、声学风格推荐与 9 种引擎实时切换</sub>
</div>

<details>
<summary><b>全部 9 种渲染模式 CLI 参数对照与 3 首内置示范曲</b></summary>

<br />

#### 6 大舞台模版（9 种渲染模式）

| 模版 | 舞台类型 | `--mode` / `--style` 参数 | 画面比例 | 渲染路线 |
| :---: | :--- | :--- | :---: | :--- |
| **M1** | 竖落手账留白流 | `vertical-cascade`（内置 5 套贴纸主题） | `9:16` | `graphic-25d`（`15/15` 门禁） |
| **M2** | 横卷时间轴长卷 | `horizontal-runner` | `16:9` | `graphic-25d`（`14/14` 门禁） |
| **M3** | 阶梯立面剧场 / 影箱 | `paper-diorama` · `luminous-glass` · `ink-musicbox` | `9:16` | `cycles-baked` / `procedural-v7` |
| **M4** | 俯视圆台水境 / 星盘 | `rain-lotus-mirror` · `orbital-astrolabe` | `9:16` | `cycles-baked` |
| **M5** | 开放式 3D 云海漫游 | `coaster-3d` | `9:16` | `procedural-v7` |
| **M6** | 封闭式高速水晶长廊 | `cyber-pulse-highway` | `9:16` | `cinema-optical` |

#### 3 首内置免版权示范曲（`demos/`）

| Slug | 曲名 | 音频与歌词来源 | 默认主题 | 开源协议 |
| :--- | :--- | :--- | :--- | :--- |
| `summer-breeze` | Summer Breeze | 原创吉他＋卡林巴＋原创歌词（60s） | `botanical-summer` | CC0-1.0 / MIT |
| `shuidiaogetou` | 水调歌头 | 原创五声古筝＋苏轼（1076）公版词作（62s） | `ink-porcelain` | CC0-1.0 / Public Domain |
| `nocturne-etude` | Moonlit Etude | 原创 F 小调钢琴练习曲、纯器乐（70s） | `moonlit-nocturne` | CC0-1.0 / MIT |

*(全部 3 首示范曲均可通过 `python3 pipeline/generate_demos.py` 确定性重新生成。)*

</details>

---

<a id="philosophy"></a>

## 设计理念

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/philosophy-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/assets/philosophy-light.svg" />
  <img src="./docs/assets/philosophy-light.svg" alt="Marble Music Studio 四条核心设计理念" width="100%" />
</picture>

1. **音符先行，逆向解物理**：常见音频可视化只是让图形随音量跳动，传统物理引擎丢球弹跳几秒就会偏离拍点。引擎先解析出每个音符与歌词的毫秒级时间点，再用牛顿运动学反推唯一的抛物线轨迹、撞击块角度与运镜曲线。
2. **把视觉底线写成自动化门禁**：审美可以靠主观调整，但“不出事故”必须靠代码守住。开渲前自动执行 15 项构图与踩点审计，直接拦截歌词重叠、弹珠穿模、出画裁切与节奏漂移。
3. **预烘焙 × 实时光学**：逐帧离线路径追踪渲染 60fps 视频动辄数小时，纯程序化 3D 又容易有塑料感。引擎用 Blender Cycles 在约 3 分钟内预烘焙 2K 双态实景舞台，再交由 Three.js 线性 HDR 管线做 60fps 实时光学与水面焦散合成。
4. **开源引擎与私有曲库解耦**：公开仓库只保留引擎代码与 3 首免版权示范曲；个人与商业版权歌曲存放在仓库外部的独立目录中，引擎随时拉取更新，个人创作不污染 Git 历史。

---

<a id="architecture"></a>

## 系统架构

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/architecture-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="./docs/assets/architecture-light.svg" />
  <img src="./docs/assets/architecture-light.svg" alt="Marble Music Studio 四层正交架构图" width="100%" />
</picture>

核心物理求解器与渲染代码位于 `engine/`，采用原生 ESM 同时驱动浏览器工作台与离线渲染管线，确保实时预览与 60fps 导出成片保持帧级一致。

---

<a id="private-vault"></a>

## 私有版权曲库（Private Vault）

如果需要长期制作带版权的歌曲，或为单曲沉淀专属分镜与配色（`theme.json`），可将曲库目录建在开源仓库外部并关联至本地 `.env.local`（已被 `.gitignore` 忽略）：

```bash
# 1) 在仓库外部初始化私有曲库并关联
npm run studio -- init ../marble-private-vault --link

# 2) 导入本地音频或 MIDI（支持附带 LRC 歌词）
npm run studio -- import ./my-song.mp3 --lrc ./my-song.lrc

# 3) 按 slug 预览或导出（成片写入私有库 output/，开源仓保持干净）
npm run studio -- preview my-song
npm run studio -- render my-song --style auto --auto-clip
```

完整目录规范与单曲 `theme.json` 覆盖语法见 **[私有作品库指南](./docs/PRIVATE_VAULT_GUIDE.md)**。

---

<a id="cli"></a>

## 常用命令与进阶配置

| 用途 | 命令 |
| :--- | :--- |
| 检查本机环境（Node / FFmpeg / Chrome / Python / Vault） | `npm run studio -- doctor` |
| 查看全部内置风格与模式 ID | `npm run studio -- styles` |
| 生成 8 帧 4×2 构图抽检拼图（约 10 秒） | `npm run studio -- shots summer-breeze --style paper-diorama` |
| 运行 15 项踩点与构图放行审计 | `npm run studio -- audit summer-breeze --mode vertical-cascade` |
| 生成抖音 9:16 / 小红书 3:4 / B 站 16:9 封面（需 Python Tier 1） | `npm run studio -- covers ./output.mp4 --song summer-breeze` |
| 打包纯静态 GitHub Pages 站点到 `dist/`（约 11.8 MB） | `npm run build:pages` |
| 运行完整自动化回归测试 | `npm test` |

<details>
<summary><b>可选 Python 依赖分层（Tier 1 / Tier 2）与跨平台 GPU 加速</b></summary>

<br />

| 层级 | 安装命令 | 体积 | 扩展能力 |
| :--- | :--- | :---: | :--- |
| **Tier 0 · 默认** | `npm install` | 约 150 MB | 浏览器工作台、GitHub Pages、`preview` / `recommend` / `audit` / `import` / `render` |
| **Tier 1 · Python Core** | `pip install -r pipeline/requirements-core.txt` | 约 100 MB | 物理碰撞拟音（`synth_foley.py`）、三平台封面生成（`generate_covers.py`）、示范曲复现 |
| **Tier 2 · Python AI** | `pip install -r pipeline/requirements-ai.txt` ＋ `npm run setup:sofa` | 约 3 GB | Demucs 4 轨人声分离 ＋ SOFA 歌声逐字强制对齐（`npm run studio -- align`） |

PyTorch 自动按 `CUDA -> Apple MPS -> CPU` 选择设备；Blender Cycles 舞台烘焙自动按 `OptiX -> CUDA -> HIP -> Metal -> oneAPI -> CPU` 降级（可通过 `CYCLES_BACKEND=AUTO` 指定）。

</details>

<details>
<summary><b>GitHub Pages 部署、项目边界（Non-Goals）与开放契约</b></summary>

<br />

- **部署纯静态在线试玩版**：Fork 或推送仓库至 GitHub，在 **Settings -> Pages -> Source** 选择 **GitHub Actions**，推送 `main` 或手动触发 **Deploy Live Web Studio to GitHub Pages** 即可发布（由 `pipeline/build_pages.mjs` 自动裁剪 Three.js 运行时与 Draco WASM，无 `node_modules`）。
- **项目边界（Non-Goals）**：不做通用多轨非线性视频剪辑器；不做多租户云端渲染 SaaS；公开仓库绝不夹带商业版权音轨、歌词或私有模型权重；核心主干不做逐帧离线 Cycles 路径追踪视频渲染。
- **开放导演契约**：如需对接外部自动化分镜与审片编排工具，参见 **[开放契约适配指南](./docs/ENGINE_ADAPTER.md)** 与 `.mv-studio.yaml`。

</details>

---

**社区与协议** · 欢迎提交新贴纸主题、舞台渲染器或分词优化：[贡献指南](./CONTRIBUTING.md) · [行为准则](./CODE_OF_CONDUCT.md) · [安全政策](./SECURITY.md) · [更新日志](./CHANGELOG.md) · [第三方声明](./THIRD_PARTY_NOTICES.md)

源代码采用 [MIT License](./LICENSE) · 预烘焙 3D 资产（`assets/baked/`）采用 CC-BY-4.0 · 内置示范曲（`demos/`）采用 CC0-1.0 / Public Domain。
