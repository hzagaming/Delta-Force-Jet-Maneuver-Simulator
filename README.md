# 三角洲行动 · 全面战场 — 战斗机机动模拟器

非官方粉丝向 3D 网页训练模拟器：驾驶 F-45A / DF-07 在沙洲山谷制空、对地压制与瞄准练习。<br />
当前版本 **v1.6.0**：`Shift` 改为拉升 / 悬停上升、`Ctrl` 为下降（`Space+Shift` 最大加力）；新增第三人称跟随视角与完整快捷键表；设置 8 类 71 项。

- **在线体验**：<https://hzagaming.github.io/Delta-Force-Jet-Maneuver-Simulator/>
- **更新公告**：<https://hzagaming.github.io/Delta-Force-Jet-Maneuver-Simulator/announcement/index.html>
- **3D 模型测试台**：<https://hzagaming.github.io/Delta-Force-Jet-Maneuver-Simulator/lab.html>
- **仓库**：<https://github.com/hzagaming/Delta-Force-Jet-Maneuver-Simulator>

![主界面](docs/screenshots/menu.webp)

![设置弹窗 · 场景配色](docs/screenshots/settings.webp)

![快捷键表](docs/screenshots/keyguide.webp)

![HUD 布局编辑](docs/screenshots/layout.webp)

![第三人称跟随视角](docs/screenshots/follow.webp)

![Alt 精瞄与机炮辅助](docs/screenshots/aim-precision.webp)

![夜战主题](docs/screenshots/theme.webp)

![上帝模式 · 纯坐标轴](docs/screenshots/god.webp)

![上帝模式 · 地形世界](docs/screenshots/god-terrain.webp)

![上帝模式 · 自由视角](docs/screenshots/god-free.webp)

## v1.6.0 更新

- **键位重做**：`Shift` 改为拉升 / 悬停上升（最大化向上），`Ctrl` 下降；正常飞行时为最大俯仰输入，悬停时为垂直升降，保留平滑响应。`Shift` 不再是开火或最大加力键，`Space` 负责加力，`Space+Shift` 为最大加力。
- **第三人称跟随**：设置 → 镜头新增「第三人称跟随视角」开关，默认关闭；开启后用平滑跟随镜头替代刚性追尾，镜头标签显示「跟随」，保留 `C` 切换舱内。
- **快捷键表**：设置新增「快捷键」标签，集中列出飞行、战斗、镜头与系统键位；支持搜索，并随新键位显示 `Shift 拉升 / Ctrl 下降 / Space+Shift 最大加力`。
- **设置扩展**：8 个分类共 71 项参数，新增第三人称跟随开关；v1.5.0 的界面缩放、HUD 布局编辑、Alt 精瞄、机炮辅助全部保留。
- **历史公告**：v1.0.4–v1.5.0 的公告全部保留在公告页更新栏。
- README、截图与更新公告同步到 v1.6.0。

## 玩法速览

- **四种模式**：开始作战（8 架敌机、2 座防空、1 座雷达与 F-45A 僚机）、自由飞行（7 种机动教学）、瞄准练习（4 架靶机 + 4 个地面靶）、上帝模式（默认纯坐标轴网格，`B` 切换真实地形；蓝方 F-45A 制空 vs 红方 DF-07 的 1v1 狗斗）。
- **默认武装**：F-45A 火箭弹，30mm 机炮 × 600、16 发火箭弹、4 组热诱弹，无空空导弹；另有 F-45A 制空、F-45A 对地与 DF-07 可选。
- **场景主题与配色**：6 套主题覆盖天空、雾效、光照与地表基调；地表染色、水体、云层、我方、敌方、坐标网格与坐标背景可逐项自定义。
- **界面与布局**：设置中调整整体界面缩放；暂停菜单点击「界面布局」拖动组件位置，完成后自动保存。
- **精瞄与辅助**：按住 `Alt` 缩小视野并降低鼠标灵敏度；机炮辅助在目标靠近准星时修正弹道，可在设置中调整强度或关闭。
- **跟随视角**：设置 → 镜头可开启第三人称平滑跟随（默认关闭），用平滑跟随替代刚性追尾；`C` 在跟随或追尾与舱内之间切换。
- **HUD 定制**：姿态梯、速度高度带、雷达、目标标记、准星落点、警告与任务 / 武器 / 键位 / 顶部统计面板均可独立开关。
- **瞄准练习**：按 `T` 切换靶标，实时统计命中 / 射击 / 命中率；清空或弹药耗尽后自动补给。
- **机动**：`1–7` 筋斗 / 因麦曼 / 破S / 横滚 / 急转规避 / 高悠悠 / 低悠悠；教学步骤随阶段高亮。上帝模式中 `1/2` 用于武器切换，`3–7` 仍为机动。
- **加力与悬停**：`Shift` 拉升 / 悬停上升，`Ctrl` 下降；`Space` 加力，`Space+Shift` 最大加力（默认 5 秒燃料，可在设置中调整）；`Z` 悬停 / 恢复飞行。
- **操作**：`↑↓` 或鼠标俯仰，`A/D` 滚转，`Q/E` 偏航，`W/S` 油门；`左键` 发射当前武器，`R` 空空导弹，`G` 火箭弹，`X` 热诱弹；`C` 镜头（上帝模式循环上帝 / 追尾或跟随 / 舱内），`V` 世界坐标轴，`Esc` 暂停，`M` 静音。上帝模式：`1` 机炮 / `2` 火箭弹，右键拖动自由视角，滚轮缩放，`F` 切换 AI 自动狗斗，`B` 切换地形 / 纯坐标轴背景；按住 `Alt` 精瞄。
- **设置**：主菜单或暂停菜单点击「设置」打开设置弹窗；8 个分类、71 项参数，并新增完整快捷键表；支持搜索、颜色实时预览、恢复默认与自动保存。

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
