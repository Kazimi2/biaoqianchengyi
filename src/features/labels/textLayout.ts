import polylabel from 'polylabel';
import { tagChars } from '../../domain/tags';
import type { Point, Region, TextMode } from '../../types';
import { bounds } from '../cutting/geometry';

export interface TextGlyph {
  char: string;
  x: number;
  y: number;
  rotate: number;
  size: number;
  scaleX?: number;
  scaleY?: number;
  skewX?: number;
}

export interface TextLine {
  id: string;
  text: string;
  glyphs: TextGlyph[];
}

export function regionPole(region: Region): Point {
  const result = polylabel([region.points.map((point) => [point.x, point.y])], 1);
  return { x: result[0], y: result[1] };
}

/** 一枚标签最多四个字，超出的部分不会进入衣面。 */
interface Span {
  start: Point;
  end: Point;
  control?: Point;
}

function quadraticAt(span: Span, t: number): { point: Point; angle: number } {
  const control = span.control ?? {
    x: (span.start.x + span.end.x) / 2,
    y: (span.start.y + span.end.y) / 2,
  };
  const mt = 1 - t;
  const point = {
    x: mt * mt * span.start.x + 2 * mt * t * control.x + t * t * span.end.x,
    y: mt * mt * span.start.y + 2 * mt * t * control.y + t * t * span.end.y,
  };
  const tangent = {
    x: 2 * mt * (control.x - span.start.x) + 2 * t * (span.end.x - control.x),
    y: 2 * mt * (control.y - span.start.y) + 2 * t * (span.end.y - control.y),
  };
  const angle = (Math.atan2(tangent.y, tangent.x) * 180) / Math.PI;
  return { point, angle };
}

function quadraticLength(span: Span, steps = 14): number {
  let total = 0;
  let previous = quadraticAt(span, 0).point;
  for (let index = 1; index <= steps; index += 1) {
    const next = quadraticAt(span, index / steps).point;
    total += Math.hypot(next.x - previous.x, next.y - previous.y);
    previous = next;
  }
  return total;
}

/**
 * 求衣片的主方向。以顶点协方差的主轴为文字基线，
 * 让文字顺着斜裁衣片转动，而不是永远保持水平。
 */
function dominantFrame(region: Region, pole: Point) {
  const count = region.points.length;
  const centroid = region.points.reduce(
    (sum, point) => ({ x: sum.x + point.x / count, y: sum.y + point.y / count }),
    { x: 0, y: 0 },
  );
  let xx = 0;
  let xy = 0;
  let yy = 0;
  region.points.forEach((point) => {
    const dx = point.x - centroid.x;
    const dy = point.y - centroid.y;
    xx += dx * dx;
    xy += dx * dy;
    yy += dy * dy;
  });

  let angle = (Math.atan2(2 * xy, xx - yy) * 90) / Math.PI;
  while (angle > 90) angle -= 180;
  while (angle < -90) angle += 180;
  const radians = (angle * Math.PI) / 180;
  const axis = { x: Math.cos(radians), y: Math.sin(radians) };
  const normal = { x: -axis.y, y: axis.x };
  const projected = region.points.map((point) => ({
    along: point.x * axis.x + point.y * axis.y,
    across: point.x * normal.x + point.y * normal.y,
  }));
  const alongValues = projected.map((point) => point.along);
  const acrossValues = projected.map((point) => point.across);
  const minAlong = Math.min(...alongValues);
  const maxAlong = Math.max(...alongValues);
  const minAcross = Math.min(...acrossValues);
  const maxAcross = Math.max(...acrossValues);
  const middle = {
    x: axis.x * (minAlong + maxAlong) / 2 + normal.x * (minAcross + maxAcross) / 2,
    y: axis.y * (minAlong + maxAlong) / 2 + normal.y * (minAcross + maxAcross) / 2,
  };

  return {
    angle,
    axis,
    length: Math.max(12, (maxAlong - minAlong) * 0.9),
    thickness: Math.max(10, (maxAcross - minAcross) * 0.82),
    center: { x: pole.x * 0.72 + middle.x * 0.28, y: pole.y * 0.72 + middle.y * 0.28 },
  };
}

/** 文字作为一整块做非等比缩放，长宽分别贴合衣片，产生拉伸与压缩。 */
function fittedGlyphs(region: Region, text: string, pole: Point): TextGlyph[] {
  const chars = tagChars(text);
  const frame = dominantFrame(region, pole);
  const baseSize = 100;
  const scaleX = Math.max(0.08, Math.min(4, frame.length / (chars.length * baseSize)));
  const scaleY = Math.max(0.16, Math.min(3.2, frame.thickness / baseSize));
  return chars.map((char, index) => {
    const offset = (index - (chars.length - 1) / 2) * baseSize * scaleX;
    return {
      char,
      x: frame.center.x + frame.axis.x * offset,
      y: frame.center.y + frame.axis.y * offset,
      rotate: frame.angle,
      size: baseSize,
      scaleX,
      scaleY,
      skewX: -7,
    };
  });
}

/**
 * 一枚标签只出现一次：默认沿衣片主轴旋转并做非等比拉伸，
 * 让整段文字撑满衣片；竖排与弧形仍作为可选的人工排版方式。
 */
export function layoutText(region: Region, text: string, mode: TextMode): TextLine[] {
  const box = bounds(region.points);
  const width = Math.max(1, box.maxX - box.minX);
  const height = Math.max(1, box.maxY - box.minY);
  const pole = regionPole(region);
  const chars = tagChars(text);
  if (chars.length === 0) return [];

  const horizontal = mode === 'vertical' ? false : width >= height;
  const along = horizontal ? width : height;
  const thickness = horizontal ? height : width;

  if (mode === 'curve') {
    const bend = Math.min(along * 0.16, thickness * 0.55, 48);
    const span: Span = horizontal
      ? {
          start: { x: box.minX, y: pole.y + bend * 0.4 },
          end: { x: box.maxX, y: pole.y + bend * 0.4 },
          control: { x: pole.x, y: pole.y - bend },
        }
      : {
          start: { x: pole.x + bend * 0.4, y: box.minY },
          end: { x: pole.x + bend * 0.4, y: box.maxY },
          control: { x: pole.x - bend, y: pole.y },
        };
    const arc = Math.max(1, quadraticLength(span));
    const size = Math.max(6, Math.min(arc / chars.length * 1.2, thickness * 0.82));
    const glyphs = chars.map((char, index) => {
      const { point, angle } = quadraticAt(span, (index + 0.5) / chars.length);
      return { char, x: point.x, y: point.y, rotate: angle, size, skewX: -4 };
    });
    return [{ id: 'curve', text, glyphs }];
  }

  if (mode === 'stretch') {
    return [{ id: 'fitted', text, glyphs: fittedGlyphs(region, text, pole) }];
  }

  const size = Math.max(6, Math.min(along / chars.length, thickness * 0.92));
  const used = size * chars.length;
  const gap = chars.length > 1 ? Math.max(0, (along - used) / (chars.length - 1)) : 0;
  const glyphs = chars.map((char, index) => {
    const offset = size / 2 + index * (size + gap);
    return horizontal
      ? { char, x: box.minX + offset, y: pole.y, rotate: 0, size }
      : { char, x: pole.x, y: box.minY + offset, rotate: 0, size };
  });
  return [{ id: horizontal ? 'row' : 'column', text, glyphs }];
}
