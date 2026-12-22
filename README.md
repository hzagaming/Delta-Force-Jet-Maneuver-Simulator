# 三角洲行动 · 全面战场 — 战斗机机动模拟器

非官方粉丝向 3D 网页训练模拟器：驾驶 F-45A / DF-07 在沙洲山谷制空、对地压制与瞄准练习。<br />
当前版本 **v1.0.5**：F-45A 键位按官方操作习惯重排，舱内改为高可视一体式座舱；继续保留 3D 模型测试台与公告页。

- **在线体验**：<https://hzagaming.github.io/Delta-Force-Jet-Maneuver-Simulator/>
- **更新公告**：<https://hzagaming.github.io/Delta-Force-Jet-Maneuver-Simulator/announcement/index.html>
- **3D 模型测试台**：<https://hzagaming.github.io/Delta-Force-Jet-Maneuver-Simulator/lab.html>
- **仓库**：<https://github.com/hzagaming/Delta-Force-Jet-Maneuver-Simulator>

![主界面](docs/screenshots/menu.webp)

## v1.0.5 更新

- 键位：`W/S` 油门，鼠标或 `↑↓` 俯仰；`A/D` 滚转，`Q/E` 偏航；`Space` 加力，`Shift` 最大加力；`Z` 悬停，`Ctrl` 下降，`C` 舱内视角；机炮改为鼠标左键。
- 座舱：F-45A 改为无弓形框的一体式气泡舱；舱内视角移除厚重外框、侧翼和仪表板，仅保留细边线与轻微玻璃色调。
- 模型台：DF-07 带独立翼下导弹时按机体居中，修正模型高度基准；模型测试台继续可用。
- README 与公告页更新到 v1.0.5。

## 玩法速览

- **三种模式**：开始作战（8 架敌机、2 座防空、1 座雷达与 F-45A 僚机）、自由飞行（7 种机动教学）、瞄准练习（4 架靶机 + 4 个地面靶）。
- **默认武装**：F-45A 火箭弹，30mm 机炮 × 600、16 发火箭弹、4 组热诱弹，无空空导弹；另有 F-45A 制空、F-45A 对地与 DF-07 可选。
- **瞄准练习**：按 `T` 切换靶标，实时统计命中 / 射击 / 命中率；清空或弹药耗尽后自动补给。
- **机动**：`1–7` 筋斗 / 因麦曼 / 破S / 横滚 / 急转规避 / 高悠悠 / 低悠悠；教学步骤随阶段高亮。
- **加力与悬停**：`Space` 加力，`Shift` 最大加力（共享 5 秒燃料）；`Z` 悬停 / 恢复飞行，`Ctrl` 下降。
- **操作**：`↑↓` 或鼠标俯仰，`A/D` 滚转，`Q/E` 偏航，`W/S` 油门；`左键` 机炮，`R` 空空导弹，`G` 火箭弹，`X` 热诱弹；`C` 舱内视角，`V` 坐标轴，`Esc` 暂停，`M` 静音。

![瞄准练习](docs/screenshots/aim.webp)

![F-45A 最大加力](docs/screenshots/afterburner.webp)

![一体式座舱](docs/screenshots/cockpit.webp)

![3D 坐标轴](docs/screenshots/axes.webp)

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
