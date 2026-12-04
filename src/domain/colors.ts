import type { Category } from '../types';

export const CATEGORY_COLORS: Record<Category, string> = {
  appearance: '#d9362b',
  personality: '#176b52',
  identity: '#76502f',
  hobby: '#171714',
};

export interface TextColor {
  id: string;
  label: string;
  value: string;
}

export const TEXT_COLORS: TextColor[] = [
  { id: 'ink', label: '墨黑', value: '#191916' },
  { id: 'red', label: '朱红', value: '#d9362b' },
  { id: 'green', label: '松绿', value: '#176b52' },
  { id: 'brown', label: '赭棕', value: '#76502f' },
  { id: 'blue', label: '藏青', value: '#274268' },
  { id: 'ochre', label: '芥黄', value: '#b8801c' },
  { id: 'plum', label: '绛紫', value: '#5c2b52' },
];

export function placementColor(category: Category, color?: string): string {
  return color ?? CATEGORY_COLORS[category];
}
