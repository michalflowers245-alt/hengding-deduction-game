# 实际代码结构

本文件按当前仓库中的源文件整理。设计文档中仍规划但尚未编写的模块不会列为现有功能。

```text
index.html
vite.config.js
src/
  main.js                 # Three.js 场景、主循环、交互和界面流程
  style.css               # HUD、对话框、标题页、赌局与结算界面
  core/
    state.js              # 游戏状态、localStorage 存档
    input.js              # 键盘输入
    audio.js              # 浏览器 Web Audio 音效
  systems/
    player.js             # 第一人称/越肩视角角色移动和碰撞
  scenes/
    oldDistrict.js        # 旧城区场景和交互点
  gambles/
    minority.js           # 少数决断规则、NPC 选数和胜负
  data/
    content.js            # NPC 台词、任务与线索内容
data/
  minority.json           # 设计期规则说明；未被运行时代码读取
docs/
  00-OVERVIEW.md
  01-CHAPTER1.md
  02-GAMBLE-MINORITY.md
  03-ARCHITECTURE.md
  04-ROADMAP.md
```

## 运行时边界

- `src/main.js` 组合状态、输入、场景、规则和 DOM 界面。
- `src/core/state.js` 管理内存状态与本地存档；无服务端。
- `src/gambles/minority.js` 独立计算平均数、系数、目标值与胜者。运行时规则以该模块的 `minorityConfig` 为准。
- `data/minority.json` 目前是参考资料，不是数据驱动运行时配置；文档与代码的这处差异已明确标注，后续可再改成单一配置来源。
