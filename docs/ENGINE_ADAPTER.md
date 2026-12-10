# Marble Music Studio — 开放导演契约适配指南（Engine Adapter）

本仓库通过根目录的 `.mv-studio.yaml` 与薄消费脚本 `pipeline/consume_storyboard.mjs` 对接外部引擎无关的开放分镜与 LookDev 编排工具（可选），保持严格单向依赖：**工程只消费标准化 JSON 契约，绝不向上游编排层反向渗透仓库路径或私有代码。**

## 1. 契约工作目录结构

每个曲目在 `demos/<slug>/production/`（开源内置示范曲）或 `$MARBLE_VAULT_DIR/songs/<slug>/production/`（挂载私有创作库 `Private Vault` 时）下维护标准化契约包：
- `01-blueprint.md` + `01-storyboard.v2.json`（Stage 1 产出）
- `02-lookdev/direction_{a,b,c}.png` + `02-lookdev/beauty_probe_*.png` + `02-lookdev/02-lookdev-lock.json`（Stage 2 产出与 G2 拍板锁版）
- `adapter_plan.json`（由 `node pipeline/consume_storyboard.mjs --song <slug>` 自动翻译生成）
- `03-render/preview_6s.mp4` & `final_60fps.mp4`（Stage 3 产出）
- `04-critic/dense_strip_24f.jpg` & `04-critic-report.json`（Stage 4 隔离审片产出）
- `05-publish/`（Stage 5 封面与多平台宣发包）

## 2. 6 大成熟舞台模版（M1～M6）、发声载体与 Cycles 烘焙边界

本仓库明确坚守 **「M1～M6 成熟验证舞台 ＋ Cycles 预烘焙静态/双态实景（约 3 分钟）＋ Three.js `60fps` 公共电影光学管线（`cinemaPipeline.js`，约 2 分钟出全片）」** 主干甜点，**严禁在主干仓内维护逐帧 Cycles 离线渲染整支视频的平行脚本**。

| 模版 | 名称 | 代表风格 / 模式 | 默认发声载体 (`carrierType`) | 工艺代际 (`craftTier`) |
| :---: | :--- | :--- | :---: | :---: |
| **M1** | 竖落手账留白流 | `vertical-cascade`（9:16 贴纸/瓷盘/古典琴键/路径嵌字） | `marble` | `graphic-25d` |
| **M2** | 横卷时间轴长卷 | `horizontal-runner`（16:9 横卷视差） | `marble` | `graphic-25d` |
| **M3** | 阶梯立面剧场 / 影箱机关 | S4 胡桃木影箱 / S2 黑金匣 / S1 宋韵青花 | `marble` | `cycles-baked` / `procedural-v7` |
| **M4** | 俯视圆台星盘 / 水境 | S5 江南雨荷 / S8 机械浑天仪 | `marble` | `cycles-baked` |
| **M5** | 开放式 3D 云海漫游 | S3 云海飞檐过山车（规划 S6 纪念碑谷） | `marble` | `procedural-v7` |
| **M6** | 封闭式高速碎晶长廊 | S7 暗夜水晶长廊 | `marble` | `cinema-optical` |

当 `02-lookdev-lock.json` 声明 `render_strategy_hint` 与 `motion_and_world_coherence` 时，本工程按以下原则落盘：
- **`offline_path_traced_bake`**：仅使用 `pipeline/cycles_bake_lib.py`（Blender Cycles 跨平台 GPU 自动探测：OptiX / CUDA / HIP / Metal / oneAPI / CPU）输出 10 秒级 `--beauty-only` 棚拍静帧给人类核验，再烘焙 Draco GLB ＋ 2K 双态 HDR 贴图给 Three.js `60fps` 渲染器加载。
- **`procedural_optical_shader`**：直接复用 `engine/render/cinemaPipeline.js`（4×MSAA Linear HDR ＋ 选择性 SSR ＋ 7× 快门模糊 ＋ 35mm 颗粒后期 ＋ ACES）。
- **载体与世界观自洽**：`consume_storyboard.mjs` 支持读取 `motion_and_world_coherence.visual_carrier_form` 映射可扩展的 `carrierType`（M1～M6 成熟基线默认 `marble`），避免强塞不自洽载体造成审美违和。
- **G4b 人类观片门禁**：6 秒试片通过隔离审片 `PASS` 后，必须先经人类亲眼播放带音轨的 `preview_6s.mp4` 并在审片报告中确认放行，方可启动全片终渲。

## 3. 常用适配命令

```bash
# 1. 消费开放契约（未过 G2 人类拍板自动报错拦截）
node pipeline/consume_storyboard.mjs --song <slug>

# 2. 渲染 6 秒高潮动态试片送 G4a 隔离审片 + G4b 人类观片（私有曲库请附加 --vault <vault_dir>）
node pipeline/render_video.mjs --song <slug> --style <styleId> --carrier <carrierType> --start <preview_start> --duration 6 --fps 60 --no-covers --out demos/<slug>/production/03-render/preview_6s.mp4

# 3. G4a + G4b 双重过审后全片终渲与技术放行门禁
node pipeline/audit_plan.mjs --song <slug>
node pipeline/render_video.mjs --song <slug> --style <styleId> --carrier <carrierType> --clip --fps 60 --out demos/<slug>/production/03-render/final_60fps.mp4
```
