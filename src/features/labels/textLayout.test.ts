import { describe, expect, it } from 'vitest';
import { GARMENT_OUTLINE } from '../../data/garment';
import type { Region, TextMode } from '../../types';
import { layoutText, regionPole } from './textLayout';

const rectangle: Region = {
  id: 'rectangle',
  points: [{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 120, y: 80 }, { x: 0, y: 80 }],
};
const garment: Region = { id: 'garment', points: GARMENT_OUTLINE };
const modes: TextMode[] = ['stretch', 'vertical', 'curve'];

describe('标签文字排版', () => {
  it.each(modes)('%s 模式只排一段文字，字符与标签完全一致', (mode) => {
    const lines = layoutText(rectangle, '隐秘温柔', mode);
    expect(lines).toHaveLength(1);
    const [line] = lines;
    expect(line.text).toBe('隐秘温柔');
    expect(line.glyphs.map((glyph) => glyph.char).join('')).toBe('隐秘温柔');
    line.glyphs.forEach((glyph) => {
      expect(Number.isFinite(glyph.x)).toBe(true);
      expect(Number.isFinite(glyph.y)).toBe(true);
      expect(Number.isFinite(glyph.rotate)).toBe(true);
      expect(glyph.size).toBeGreaterThan(0);
    });
  });

  it.each(modes)('%s 模式的文字跨度接近区域长边', (mode) => {
    const [line] = layoutText(rectangle, '隐秘温柔', mode);
    const xs = line.glyphs.map((glyph) => glyph.x);
    const ys = line.glyphs.map((glyph) => glyph.y);
    const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    expect(span).toBeGreaterThanOrEqual(60);
  });

  it('长文本会被截到四个字，短词原样排入完整礼服轮廓', () => {
    for (const text of ['肩背笔直，像用丁字尺校准过', '养鸽']) {
      for (const mode of modes) {
        const lines = layoutText(garment, text, mode);
        expect(lines).toHaveLength(1);
        expect(lines[0].glyphs).toHaveLength(Math.min(4, Array.from(text).length));
        expect(lines[0].glyphs.every((glyph) => Number.isFinite(glyph.x) && Number.isFinite(glyph.y))).toBe(true);
      }
    }
  });

  it('内部代表点位于矩形内部且坐标有限', () => {
    const pole = regionPole(rectangle);
    expect(pole.x).toBeGreaterThan(0);
    expect(pole.x).toBeLessThan(120);
    expect(pole.y).toBeGreaterThan(0);
    expect(pole.y).toBeLessThan(80);
  });
});
