# 三角洲行动 · 全面战场 — 战斗机机动模拟器

非官方粉丝向 3D 网页训练模拟器：驾驶 F-45A / DF-07 在沙洲山谷制空、对地压制与瞄准练习。<br />
当前版本 **v1.9.0**：新增「转弯半径倍率」设置，默认收紧至 0.85×；第三人称跟随镜头完全跟随飞机朝向与滚转；鼠标驾驶默认保持开启；设置 8 类 75 项。

- **在线体验**：<https://hzagaming.github.io/Delta-Force-Jet-Maneuver-Simulator/>
- **更新公告**：<https://hzagaming.github.io/Delta-Force-Jet-Maneuver-Simulator/announcement/index.html>
- **3D 模型测试台**：<https://hzagaming.github.io/Delta-Force-Jet-Maneuver-Simulator/lab.html>
- **仓库**：<https://github.com/hzagaming/Delta-Force-Jet-Maneuver-Simulator>

![主界面](docs/screenshots/menu.webp)

![设置弹窗 · 场景配色](docs/screenshots/settings.webp)

![音效与配乐](docs/screenshots/audio.webp)

![转弯半径](docs/screenshots/turn.webp)

![俯仰按键翻转](docs/screenshots/pitch.webp)

![快捷键表](docs/screenshots/keyguide.webp)

![HUD 布局编辑](docs/screenshots/layout.webp)

![第三人称跟随视角](docs/screenshots/follow.webp)

![Alt 精瞄与机炮辅助](docs/screenshots/aim-precision.webp)

![夜战主题](docs/screenshots/theme.webp)

![上帝模式 · 纯坐标轴](docs/screenshots/god.webp)

![上帝模式 · 地形世界](docs/screenshots/god-terrain.webp)

![上帝模式 · 自由视角](docs/screenshots/god-free.webp)

## v1.9.0 更新

- **转弯半径**：设置 → 飞行物理新增「转弯半径倍率」，默认 **0.85×**；以基准过载换算实际转弯过载，数值越小转弯越紧，1.0 回到基准半径。
- **第三人称跟随**：跟随镜头改为完全跟随飞机朝向与滚转，不再用水平线稳定镜头；鼠标滚转时视角与机身一起滚转，始终保持在飞机后方朝前。
- **鼠标操控**：鼠标驾驶保持默认开启，设置提示已明确说明；关闭后仍可用方向键 / Shift / Ctrl 操控。
- **物理联动**：转弯半径倍率同时影响可用转弯过载、G 过载显示与自动机动，基准最大过载设置仍可独立调整。
- **回归检查**：失速抖振 / 警告音、原创配乐、设置导航横向自适应、布局工具栏缩放、快捷键与 `I` 俯仰翻转全部保持正常。
- **设置与公告**：共 8 个分类 75 项参数；v1.8.0 及更早公告保留在更新栏；README、截图同步至 v1.9.0。

## 玩法速览

- **四种模式**：开始作战（8 架敌机、2 座防空、1 座雷达与 F-45A 僚机）、自由飞行（7 种机动教学）、瞄准练习（4 架靶机 + 4 个地面靶）、上帝模式（默认纯坐标轴网格，`B` 切换真实地形；蓝方 F-45A 制空 vs 红方 DF-07 的 1v1 狗斗）。
- **默认武装**：F-45A 火箭弹，30mm 机炮 × 600、16 发火箭弹、4 组热诱弹，无空空导弹；另有 F-45A 制空、F-45A 对地与 DF-07 可选。
- **场景主题与配色**：6 套主题覆盖天空、雾效、光照与地表基调；地表染色、水体、云层、我方、敌方、坐标网格与坐标背景可逐项自定义。
- **界面与布局**：设置中调整整体界面缩放；暂停菜单点击「界面布局」拖动组件位置，完成后自动保存。
- **精瞄与辅助**：按住 `Alt` 缩小视野并降低鼠标灵敏度；机炮辅助在目标靠近准星时修正弹道，可在设置中调整强度或关闭。
- **跟随视角**：设置 → 镜头可开启第三人称跟随（默认关闭）；开启后镜头完全跟随飞机朝向与滚转，`C` 在跟随或追尾与舱内之间切换。
- **HUD 定制**：姿态梯、速度高度带、雷达、目标标记、准星落点、警告与任务 / 武器 / 键位 / 顶部统计面板均可独立开关。
- **瞄准练习**：按 `T` 切换靶标，实时统计命中 / 射击 / 命中率；清空或弹药耗尽后自动补给。
- **机动**：`1–7` 筋斗 / 因麦曼 / 破S / 横滚 / 急转规避 / 高悠悠 / 低悠悠；教学步骤随阶段高亮。上帝模式中 `1/2` 用于武器切换，`3–7` 仍为机动。
- **飞行物理**：坡度载荷计入 G 过载；高速滚转 / 偏航操纵收敛；失速时机体抖振并周期性触发失速警告音。
- **音效与配乐**：`M` 静音；设置中可调主音量、背景配乐开关与配乐音量，配乐为原创合成环境音。
- **转弯 & 鼠标**：最大过载基础上新增「转弯半径倍率」默认 0.85×；鼠标驾驶默认开启。
- **加力与悬停**：`Shift` 拉升 / 悬停上升，`Ctrl` 下降；`Space` 加力，`Space+Shift` 最大加力（默认 5 秒燃料，可在设置中调整）；`Z` 悬停 / 恢复飞行。
- **操作**：`↑↓`（默认翻转，`I` 切换）、`Shift/Ctrl` 或鼠标俯仰，`A/D` 滚转，`Q/E` 偏航，`W/S` 油门；`左键` 发射当前武器，`R` 空空导弹，`G` 火箭弹，`X` 热诱弹；`C` 镜头（上帝模式循环上帝 / 追尾或跟随 / 舱内），`V` 世界坐标轴，`Esc` 暂停，`M` 静音。上帝模式：`1` 机炮 / `2` 火箭弹，右键拖动自由视角，滚轮缩放，`F` 切换 AI 自动狗斗，`B` 切换地形 / 纯坐标轴背景；按住 `Alt` 精瞄。
- **设置**：主菜单或暂停菜单点击「设置」打开设置弹窗；8 个分类、75 项参数，并新增完整快捷键表；支持搜索、颜色实时预览、恢复默认与自动保存。

![瞄准练习](docs/screenshots/aim.webp)

![F-45A 最大加力](docs/screenshots/afterburner.webp)

![一体式座舱](docs/screenshots/cockpit.webp)

![世界坐标轴](docs/screenshots/axes.webp)

![3D 模型测试台](docs/screenshots/lab.webp)


## 本地运行

需要 Node.js 22.12+。

```bash
npm install
npm run dev
npm run build
```

## 模型与授权

- F-45A：本项目原创同人近似模型，MIT；细节说明见 [src/assets/README.md](src/assets/README.md)。
- DF-07：Jet by Jeremy，CC-BY 3.0，来源 <https://poly.pizza/m/6fyLMORhgGK>。
- Three.js（MIT）、Rajdhani（SIL OFL 1.1）、Vite（MIT）；完整声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

本项目与腾讯、Team Jade 及《三角洲行动》官方无关，模型与素材均为独立制作或已授权第三方资产。
