export const DASHBOARD_COLORS = {
  accent: '#fbbf24',
  success: '#34d399',
  successArea: 'rgba(52, 211, 153, 0.14)',
  warning: '#fbbf24',
  danger: '#f87171',
  neutral: '#64748b',
  tooltipBg: '#0f172a',
  tooltipBorder: '#334155',
  tooltipTitle: '#f8fafc',
  tooltipBody: '#cbd5e1',
  axisTick: '#94a3b8',
  axisGrid: 'rgba(51, 65, 85, 0.35)',
  donutBorder: '#0f172a',
} as const;

export const INVENTORY_CATEGORY_COLORS: readonly string[] = [
  '#fbbf24', // amber-400
  '#34d399', // emerald-400
  '#f59e0b', // amber-500
  '#94a3b8', // slate-400
  '#f87171', // red-400
];

export function getCategoryColor(index: number): string {
  return INVENTORY_CATEGORY_COLORS[index % INVENTORY_CATEGORY_COLORS.length];
}
