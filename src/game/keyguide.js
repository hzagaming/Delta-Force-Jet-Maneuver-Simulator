export const KEY_GUIDE = [
  {
    label: '飞行',
    items: [
      { keys: ['W', 'S'], action: '油门 / 减速' },
      { keys: ['↑', '↓'], action: '俯仰（默认翻转，I 切换）' },
      { keys: ['A', 'D', '←', '→'], action: '滚转' },
      { keys: ['Q', 'E'], action: '偏航' },
      { keys: ['Shift'], action: '拉升 / 悬停上升（最大向上）' },
      { keys: ['Ctrl'], action: '下降 / 悬停下降' },
      { keys: ['Space'], action: '加力' },
      { keys: ['Space + Shift'], action: '最大加力' },
      { keys: ['Z'], action: '悬停 / 恢复飞行' },
      { keys: ['Alt'], action: '精瞄' },
      { keys: ['I'], action: '切换俯仰按键翻转' },
    ],
  },
  {
    label: '战斗',
    items: [
      { keys: ['鼠标左键'], action: '开火（上帝模式 1/2 切换武器）' },
      { keys: ['R', '鼠标右键'], action: '空空导弹（上帝模式右键自由视角）' },
      { keys: ['G'], action: '火箭弹' },
      { keys: ['X'], action: '热诱弹' },
      { keys: ['T'], action: '切换目标' },
      { keys: ['1–7'], action: '自动机动' },
      { keys: ['0'], action: '取消自动机动' },
    ],
  },
  {
    label: '镜头与系统',
    items: [
      { keys: ['C'], action: '切换镜头' },
      { keys: ['F'], action: '上帝模式 AI 自动狗斗' },
      { keys: ['B'], action: '上帝模式 地形 / 纯坐标轴' },
      { keys: ['V'], action: '世界坐标轴' },
      { keys: ['H'], action: '操作说明 / 暂停' },
      { keys: ['Esc'], action: '暂停' },
      { keys: ['M'], action: '静音' },
    ],
  },
];
