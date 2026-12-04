import { describe, expect, it } from 'vitest';
import type { Point, Region } from '../../types';
import {
  bounds,
  distance,
  isSimplePolygon,
  nearestPointOnBoundary,
  pointInPolygon,
  pointToSvg,
  polygonArea,
  simplifyPath,
  splitRegion,
} from './geometry';

const rectanglePoints: Point[] = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
  { x: 0, y: 100 },
];

function rectangle(): Region {
  return { id: 'root', points: rectanglePoints.map((point) => ({ ...point })) };
}

function absoluteArea(region: Region): number {
  return Math.abs(polygonArea(region.points));
}

function expectAreaConserved(parent: Region, children: [Region, Region]): void {
  expect(absoluteArea(children[0]) + absoluteArea(children[1])).toBeCloseTo(
    absoluteArea(parent),
    7,
  );
}

describe('基础几何工具', () => {
  it('计算有向面积、包围盒和距离', () => {
    expect(polygonArea(rectanglePoints)).toBe(10_000);
    expect(polygonArea(rectanglePoints.slice().reverse())).toBe(-10_000);
    expect(bounds(rectanglePoints)).toEqual({ minX: 0, minY: 0, maxX: 100, maxY: 100 });
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
    expect(pointToSvg({ x: 12.5, y: -3 })).toBe('12.5,-3');
  });

  it('判断内部、外部、边界与凹口处的点', () => {
    expect(pointInPolygon({ x: 50, y: 50 }, rectanglePoints)).toBe(true);
    expect(pointInPolygon({ x: 0, y: 50 }, rectanglePoints)).toBe(true);
    expect(pointInPolygon({ x: 101, y: 50 }, rectanglePoints)).toBe(false);

    const concave: Point[] = [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 2 },
      { x: 2, y: 2 },
      { x: 2, y: 4 },
      { x: 0, y: 4 },
    ];
    expect(pointInPolygon({ x: 3, y: 3 }, concave)).toBe(false);
  });

  it('找到边界投影并简化共线点、保留明显弯曲', () => {
    const nearest = nearestPointOnBoundary({ x: 50, y: -3 }, rectanglePoints);
    expect(nearest).toEqual({ point: { x: 50, y: 0 }, edgeIndex: 0, distance: 3 });

    expect(
      simplifyPath(
        [
          { x: 0, y: 0 },
          { x: 1, y: 0 },
          { x: 2, y: 0 },
        ],
        0.1,
      ),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 2, y: 0 },
    ]);

    const curved = simplifyPath(
      [
        { x: 0, y: 0 },
        { x: 1, y: 2 },
        { x: 2, y: 0 },
      ],
      0.1,
    );
    expect(curved).toHaveLength(3);
  });

  it('识别简单多边形和自交多边形', () => {
    expect(isSimplePolygon(rectanglePoints)).toBe(true);
    expect(
      isSimplePolygon([
        { x: 0, y: 0 },
        { x: 4, y: 4 },
        { x: 0, y: 4 },
        { x: 4, y: 0 },
      ]),
    ).toBe(false);
  });
});

describe('splitRegion 矩形切割', () => {
  it('支持横线并均分面积', () => {
    const parent = rectangle();
    const { regions } = splitRegion(
      parent,
      [
        { x: 0, y: 50 },
        { x: 100, y: 50 },
      ],
      'left',
      'right',
    );

    expect(regions.map(absoluteArea)).toEqual([5_000, 5_000]);
    expect(regions.map((region) => region.id)).toEqual(['left', 'right']);
    expectAreaConserved(parent, regions);
  });

  it('支持竖线，并把略过边界的端点吸附回去', () => {
    const parent = rectangle();
    const { regions } = splitRegion(
      parent,
      [
        { x: 50, y: -2 },
        { x: 50, y: 102 },
      ],
      'a',
      'b',
    );

    expect(regions.map(absoluteArea)).toEqual([5_000, 5_000]);
    expectAreaConserved(parent, regions);
    for (const region of regions) {
      expect(region.points).toContainEqual({ x: 50, y: 0 });
      expect(region.points).toContainEqual({ x: 50, y: 100 });
    }
  });

  it('支持顶点到顶点的斜线', () => {
    const parent = rectangle();
    const { regions } = splitRegion(
      parent,
      [
        { x: 0, y: 0 },
        { x: 100, y: 100 },
      ],
      'triangle-a',
      'triangle-b',
    );

    expect(regions.every((region) => region.points.length === 3)).toBe(true);
    expect(regions.map(absoluteArea)).toEqual([5_000, 5_000]);
    expectAreaConserved(parent, regions);
  });

  it('支持略曲路径，两个子区域使用同一切割点且面积守恒', () => {
    const parent = rectangle();
    const rawPath = [
      { x: 0, y: 50 },
      { x: 25, y: 45 },
      { x: 50, y: 55 },
      { x: 75, y: 45 },
      { x: 100, y: 50 },
    ];
    const { regions } = splitRegion(parent, rawPath, 'curved-a', 'curved-b');

    expectAreaConserved(parent, regions);
    expect(regions.every((region) => isSimplePolygon(region.points))).toBe(true);
    expect(regions.every((region) => region.points.length >= 5)).toBe(true);
    for (const cutPoint of rawPath) {
      expect(regions[0].points).toContainEqual(cutPoint);
      expect(regions[1].points).toContainEqual(cutPoint);
    }
  });

  it('不修改原区域或原始路径', () => {
    const parent = rectangle();
    const originalPoints = structuredClone(parent.points);
    const rawPath = [
      { x: 0, y: 50 },
      { x: 100, y: 50 },
    ];
    const originalPath = structuredClone(rawPath);

    splitRegion(parent, rawPath, 'a', 'b');
    expect(parent.points).toEqual(originalPoints);
    expect(rawPath).toEqual(originalPath);
  });
});

describe('splitRegion 凹多边形与无效路径', () => {
  const concave = (): Region => ({
    id: 'concave',
    points: [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 2 },
      { x: 2, y: 2 },
      { x: 2, y: 4 },
      { x: 0, y: 4 },
    ],
  });

  it('允许完全位于凹多边形内部的合法切线', () => {
    const parent = concave();
    const { regions } = splitRegion(
      parent,
      [
        { x: 0, y: 3 },
        { x: 2, y: 3 },
      ],
      'cap',
      'rest',
    );

    expect(regions.map(absoluteArea).sort((a, b) => a - b)).toEqual([2, 10]);
    expect(regions.every((region) => isSimplePolygon(region.points))).toBe(true);
    expectAreaConserved(parent, regions);
  });

  it('拒绝过短路径', () => {
    expect(() =>
      splitRegion(
        rectangle(),
        [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
        ],
        'a',
        'b',
      ),
    ).toThrow(/过短/);
  });

  it('拒绝没有从边缘画到边缘的路径', () => {
    expect(() =>
      splitRegion(
        rectangle(),
        [
          { x: 20, y: 20 },
          { x: 80, y: 80 },
        ],
        'a',
        'b',
      ),
    ).toThrow(/边缘/);
  });

  it('拒绝两端位于同一条边界边的路径', () => {
    expect(() =>
      splitRegion(
        rectangle(),
        [
          { x: 20, y: 0 },
          { x: 50, y: 20 },
          { x: 80, y: 0 },
        ],
        'a',
        'b',
      ),
    ).toThrow(/同一条边界边/);
  });

  it('拒绝自交路径', () => {
    expect(() =>
      splitRegion(
        rectangle(),
        [
          { x: 0, y: 50 },
          { x: 80, y: 20 },
          { x: 20, y: 80 },
          { x: 80, y: 80 },
          { x: 20, y: 20 },
          { x: 100, y: 50 },
        ],
        'a',
        'b',
      ),
    ).toThrow(/自交/);
  });

  it('拒绝中途越出区域的路径', () => {
    expect(() =>
      splitRegion(
        rectangle(),
        [
          { x: 0, y: 50 },
          { x: 50, y: 120 },
          { x: 100, y: 50 },
        ],
        'a',
        'b',
      ),
    ).toThrow(/越界/);
  });

  it('拒绝产生过小碎片的角部切割', () => {
    expect(() =>
      splitRegion(
        rectangle(),
        [
          { x: 0.01, y: 0 },
          { x: 0, y: 0.01 },
        ],
        'a',
        'b',
      ),
    ).toThrow(/过小/);
  });
});

describe('连续切割', () => {
  it('连续 19 刀产生 20 个简单区域并始终守恒面积', () => {
    let regions: Region[] = [rectangle()];

    for (let cutIndex = 0; cutIndex < 19; cutIndex += 1) {
      let targetIndex = 0;
      let widest = 0;
      for (let index = 0; index < regions.length; index += 1) {
        const regionBounds = bounds(regions[index].points);
        const width = regionBounds.maxX - regionBounds.minX;
        if (width > widest) {
          widest = width;
          targetIndex = index;
        }
      }

      const target = regions[targetIndex];
      const targetBounds = bounds(target.points);
      const x = (targetBounds.minX + targetBounds.maxX) / 2;
      const result = splitRegion(
        target,
        [
          { x, y: targetBounds.minY },
          { x, y: targetBounds.maxY },
        ],
        `cut-${cutIndex}-a`,
        `cut-${cutIndex}-b`,
      );
      expectAreaConserved(target, result.regions);
      regions.splice(targetIndex, 1, ...result.regions);
      expect(regions).toHaveLength(cutIndex + 2);
    }

    expect(regions).toHaveLength(20);
    expect(regions.every((region) => isSimplePolygon(region.points))).toBe(true);
    expect(regions.reduce((sum, region) => sum + absoluteArea(region), 0)).toBeCloseTo(10_000, 7);
    expect(new Set(regions.map((region) => region.id)).size).toBe(20);
  });
});
