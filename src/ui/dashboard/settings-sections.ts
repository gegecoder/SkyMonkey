export interface SettingSection {
  id: string
  label: string
  /** 设置搜索命中的关键词（中英混排，来自各设置项的名称） */
  keys: string[]
}

/** 设置页分节与搜索关键词表 */
export const SETTING_SECTIONS: SettingSection[] = [
  {
    id: 'sec-appearance',
    label: 'settings.appearance',
    keys: ['界面外观', '外观', 'appearance', '主题', 'theme', '强调', 'accent', '语言', 'locale', 'language', '浮层', 'panel'],
  },
  {
    id: 'sec-injection',
    label: 'settings.injection',
    keys: ['注入模式', '注入', 'injection', 'iframe', '沙箱', '高级', 'advanced'],
  },
  {
    id: 'sec-fx',
    label: 'settings.fx',
    keys: ['注入动画', '窜天猴', '动效', 'fx', '音效', 'sound', '点火', '位置', 'ignite', '重放', 'replay'],
  },
  {
    id: 'sec-data',
    label: 'settings.data',
    keys: ['其他设置', '数据', '回收站', '保留', 'data', 'retention'],
  },
]

function normalize(query: string): string {
  return query.trim().toLowerCase()
}

export function filterSettingSections(query: string): SettingSection[] {
  const q = normalize(query)
  if (!q) return SETTING_SECTIONS
  return SETTING_SECTIONS.filter((section) => section.keys.some((key) => key.toLowerCase().includes(q)))
}

export function hasSettingHit(query: string): boolean {
  return filterSettingSections(query).length > 0
}
