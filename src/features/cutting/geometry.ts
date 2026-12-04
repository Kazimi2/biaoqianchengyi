import type { Point, Region } from '../../types';

const EPSILON = 1e-9;
const DEFAULT_SIMPLIFY_TOLERANCE = 1.5;
const ENDPOINT_SNAP_RATIO = 0.05;
const MIN_CUT_LENGTH_RATIO = 1e-4;
const MIN_FRAGMENT_AREA_RATIO = 0.001;

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface BoundaryPoint {
  point: Point;
  edgeIndex: number;
  distance: number;
}

type SegmentContact =
  | { kind: 'none' }
  | { kind: 'point'; point: Point }
  | { kind: 'overlap' };

interface BoundaryEntry {
  point: Point;
  cut?: 0 | 1;
}

function clonePoint(point: Point): Point {
  return { x: point.x, y: point.y };
}

function samePoint(a: Point, b: Point): boolean {
  return distance(a, b) <= EPSILON;
}

function removeConsecutiveDuplicates(points: Point[]): Point[] {
  const result: Point[] = [];
  for (const point of points) {
    if (result.length === 0 || !samePoint(result[result.length - 1], point)) {
      result.push(clonePoint(point));
    }
  }
  return result;
}

function normalizePolygon(points: Point[]): Point[] {
  const result = removeConsecutiveDuplicates(points);
  if (result.length > 1 && samePoint(result[0], result[result.length - 1])) {
    result.pop();
  }
  return result;
}

function cross(a: Point, b: Point): number {
  return a.x * b.y - a.y * b.x;
}

function subtract(a: Point, b: Point): Point {
  return { x: a.x - b.x, y: a.y - b.y };
}

function pointOnSegment(point: Point, a: Point, b: Point): boolean {
  const ab = subtract(b, a);
  const ap = subtract(point, a);
  const scale = Math.max(1, Math.hypot(ab.x, ab.y) * Math.hypot(ap.x, ap.y));
  if (Math.abs(cross(ab, ap)) > EPSILON * scale) {
    return false;
  }
  return (
    point.x >= Math.min(a.x, b.x) - EPSILON &&
    point.x <= Math.max(a.x, b.x) + EPSILON &&
    point.y >= Math.min(a.y, b.y) - EPSILON &&
    point.y <= Math.max(a.y, b.y) + EPSILON
  );
}

function nearestOnSegment(
  point: Point,
  a: Point,
  b: Point,
): { point: Point; t: number; distance: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) {
    return { point: clonePoint(a), t: 0, distance: distance(point, a) };
  }
  const t = Math.max(
    0,
    Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared),
  );
  const projected = { x: a.x + t * dx, y: a.y + t * dy };
  return { point: projected, t, distance: distance(point, projected) };
}

function segmentContact(a: Point, b: Point, c: Point, d: Point): SegmentContact {
  const r = subtract(b, a);
  const s = subtract(d, c);
  const q = subtract(c, a);
  const rr = r.x * r.x + r.y * r.y;
  const ss = s.x * s.x + s.y * s.y;

  if (rr === 0 && ss === 0) {
    return samePoint(a, c) ? { kind: 'point', point: clonePoint(a) } : { kind: 'none' };
  }
  if (rr === 0) {
    return pointOnSegment(a, c, d) ? { kind: 'point', point: clonePoint(a) } : { kind: 'none' };
  }
  if (ss === 0) {
    return pointOnSegment(c, a, b) ? { kind: 'point', point: clonePoint(c) } : { kind: 'none' };
  }

  const denominator = cross(r, s);
  if (Math.abs(denominator) > EPSILON * Math.sqrt(rr * ss)) {
    const t = cross(q, s) / denominator;
    const u = cross(q, r) / denominator;
    if (t < -EPSILON || t > 1 + EPSILON || u < -EPSILON || u > 1 + EPSILON) {
      return { kind: 'none' };
    }
    const clampedT = Math.max(0, Math.min(1, t));
    return {
      kind: 'point',
      point: { x: a.x + clampedT * r.x, y: a.y + clampedT * r.y },
    };
  }

  const qLengthSquared = q.x * q.x + q.y * q.y;
  if (Math.abs(cross(q, r)) > EPSILON * Math.sqrt(rr * Math.max(1, qLengthSquared))) {
    return { kind: 'none' };
  }

  const t0 = (q.x * r.x + q.y * r.y) / rr;
  const t1 = t0 + (s.x * r.x + s.y * r.y) / rr;
  const low = Math.max(0, Math.min(t0, t1));
  const high = Math.min(1, Math.max(t0, t1));
  if (high < low - EPSILON) {
    return { kind: 'none' };
  }
  if (high - low <= EPSILON) {
    const t = Math.max(0, Math.min(1, (low + high) / 2));
    return { kind: 'point', point: { x: a.x + t * r.x, y: a.y + t * r.y } };
  }
  return { kind: 'overlap' };
}

/**
 * 返回鞋带公式计算的有向面积：逆时针为正、顺时针为负；调用方需要普通面积时取绝对值。
 */
export function polygonArea(points: Point[]): number {
  let twiceArea = 0;
  for (let index = 0; index < points.length; index += 1) {
    const next = (index + 1) % points.length;
    twiceArea += points[index].x * points[next].y - points[next].x * points[index].y;
  }
  return twiceArea / 2;
}

/** 空数组返回 min=+Infinity、max=-Infinity 的初始包围盒。 */
export function bounds(points: Point[]): Bounds {
  const result: Bounds = {
    minX: Number.POSITIVE_INFINITY,
    minY: Number.POSITIVE_INFINITY,
    maxX: Number.NEGATIVE_INFINITY,
    maxY: Number.NEGATIVE_INFINITY,
  };
  for (const point of points) {
    result.minX = Math.min(result.minX, point.x);
    result.minY = Math.min(result.minY, point.y);
    result.maxX = Math.max(result.maxX, point.x);
    result.maxY = Math.max(result.maxY, point.y);
  }
  return result;
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** 射线法点内判定；位于边界上的点也视为在多边形内。 */
export function pointInPolygon(point: Point, polygon: Point[]): boolean {
  if (polygon.length < 3) {
    return false;
  }
  let inside = false;
  for (let index = 0; index < polygon.length; index += 1) {
    const a = polygon[index];
    const b = polygon[(index + 1) % polygon.length];
    if (pointOnSegment(point, a, b)) {
      return true;
    }
    if (
      (a.y > point.y) !== (b.y > point.y) &&
      point.x < a.x + ((point.y - a.y) * (b.x - a.x)) / (b.y - a.y)
    ) {
      inside = !inside;
    }
  }
  return inside;
}

/** Ramer-Douglas-Peucker 简化，始终保留首尾点且不修改输入。 */
export function simplifyPath(points: Point[], tolerance = DEFAULT_SIMPLIFY_TOLERANCE): Point[] {
  const path = removeConsecutiveDuplicates(points);
  if (path.length <= 2) {
    return path;
  }

  const limit = Math.max(0, tolerance);
  const keep = new Array<boolean>(path.length).fill(false);
  keep[0] = true;
  keep[path.length - 1] = true;
  const stack: Array<[number, number]> = [[0, path.length - 1]];

  while (stack.length > 0) {
    const range = stack.pop();
    if (!range) {
      continue;
    }
    const [first, last] = range;
    let farthestIndex = -1;
    let farthestDistance = limit;
    for (let index = first + 1; index < last; index += 1) {
      const currentDistance = nearestOnSegment(path[index], path[first], path[last]).distance;
      if (currentDistance > farthestDistance) {
        farthestDistance = currentDistance;
        farthestIndex = index;
      }
    }
    if (farthestIndex >= 0) {
      keep[farthestIndex] = true;
      stack.push([first, farthestIndex], [farthestIndex, last]);
    }
  }

  return path.filter((_, index) => keep[index]);
}

export function nearestPointOnBoundary(point: Point, polygon: Point[]): BoundaryPoint {
  const vertices = normalizePolygon(polygon);
  if (vertices.length === 0) {
    throw new Error('多边形至少需要一个顶点');
  }

  let bestEdge = 0;
  let best = nearestOnSegment(point, vertices[0], vertices[0]);
  for (let index = 0; index < vertices.length; index += 1) {
    const candidate = nearestOnSegment(
      point,
      vertices[index],
      vertices[(index + 1) % vertices.length],
    );
    if (candidate.distance < best.distance) {
      best = candidate;
      bestEdge = index;
    }
  }

  // 顶点统一归属到以它为起点的边，避免浮点误差让端点落到相邻边上。
  const edgeEnd = vertices[(bestEdge + 1) % vertices.length];
  if (samePoint(best.point, edgeEnd)) {
    bestEdge = (bestEdge + 1) % vertices.length;
    best.point = clonePoint(edgeEnd);
  }

  return { point: best.point, edgeIndex: bestEdge, distance: best.distance };
}

export function isSimplePolygon(points: Point[]): boolean {
  const polygon = normalizePolygon(points);
  if (
    polygon.length < 3 ||
    polygon.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.y)) ||
    polygonArea(polygon) === 0
  ) {
    return false;
  }

  for (let first = 0; first < polygon.length; first += 1) {
    const a = polygon[first];
    const b = polygon[(first + 1) % polygon.length];
    for (let second = first + 1; second < polygon.length; second += 1) {
      const c = polygon[second];
      const d = polygon[(second + 1) % polygon.length];
      const contact = segmentContact(a, b, c, d);
      if (contact.kind === 'none') {
        continue;
      }
      const adjacent = second === first + 1 || (first === 0 && second === polygon.length - 1);
      if (!adjacent || contact.kind === 'overlap') {
        return false;
      }
      const shared = second === first + 1 ? b : a;
      if (!samePoint(contact.point, shared)) {
        return false;
      }
    }
  }
  return true;
}

export function pointToSvg(point: Point): string {
  return `${point.x},${point.y}`;
}

function hasSelfIntersection(path: Point[]): boolean {
  for (let first = 0; first < path.length - 1; first += 1) {
    for (let second = first + 1; second < path.length - 1; second += 1) {
      const contact = segmentContact(
        path[first],
        path[first + 1],
        path[second],
        path[second + 1],
      );
      if (contact.kind === 'none') {
        continue;
      }
      if (second !== first + 1 || contact.kind === 'overlap') {
        return true;
      }
      if (!samePoint(contact.point, path[second])) {
        return true;
      }
    }
  }
  return false;
}

function isAllowedEndpointContact(point: Point, segmentIndex: number, path: Point[]): boolean {
  if (segmentIndex === 0 && samePoint(point, path[0])) {
    return true;
  }
  return segmentIndex === path.length - 2 && samePoint(point, path[path.length - 1]);
}

function assertPathInside(path: Point[], polygon: Point[]): void {
  for (let segmentIndex = 0; segmentIndex < path.length - 1; segmentIndex += 1) {
    const a = path[segmentIndex];
    const b = path[segmentIndex + 1];
    for (let edgeIndex = 0; edgeIndex < polygon.length; edgeIndex += 1) {
      const contact = segmentContact(
        a,
        b,
        polygon[edgeIndex],
        polygon[(edgeIndex + 1) % polygon.length],
      );
      if (contact.kind === 'none') {
        continue;
      }
      if (contact.kind === 'point' && isAllowedEndpointContact(contact.point, segmentIndex, path)) {
        continue;
      }
      throw new Error('切割线越界或接触了非端点边界');
    }
    const midpoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (!pointInPolygon(midpoint, polygon)) {
      throw new Error('切割线越界，请保持在当前区域内');
    }
  }
}

function boundaryChain(entries: BoundaryEntry[], from: number, to: number): Point[] {
  const result: Point[] = [];
  let index = from;
  for (let count = 0; count <= entries.length; count += 1) {
    result.push(clonePoint(entries[index].point));
    if (index === to) {
      return result;
    }
    index = (index + 1) % entries.length;
  }
  throw new Error('无法沿边界构造切割区域');
}

/**
 * 用一条从边界到边界的开放折线切分简单多边形。输入折线会先简化，再将两端吸附到附近边界；
 * 中间点必须留在区域内，且不得接触其他边界。返回区域的顺序不表达左右或上下关系。
 */
export function splitRegion(
  region: Region,
  rawPath: Point[],
  childIdA: string,
  childIdB: string,
): { regions: [Region, Region] } {
  const polygon = normalizePolygon(region.points);
  if (!isSimplePolygon(polygon)) {
    throw new Error('待切割区域必须是有效简单多边形');
  }
  if (rawPath.length < 2 || rawPath.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.y))) {
    throw new Error('切割路径过短或包含无效坐标');
  }

  const simplified = simplifyPath(rawPath);
  if (simplified.length < 2) {
    throw new Error('切割路径过短，请从边缘画到边缘');
  }

  const start = nearestPointOnBoundary(simplified[0], polygon);
  const end = nearestPointOnBoundary(simplified[simplified.length - 1], polygon);
  const regionBounds = bounds(polygon);
  const diagonal = Math.hypot(
    regionBounds.maxX - regionBounds.minX,
    regionBounds.maxY - regionBounds.minY,
  );
  const snapTolerance = diagonal * ENDPOINT_SNAP_RATIO;
  if (start.distance > snapTolerance || end.distance > snapTolerance) {
    throw new Error('切割必须从多边形边缘开始并结束');
  }

  const snapped = simplified.map(clonePoint);
  snapped[0] = clonePoint(start.point);
  snapped[snapped.length - 1] = clonePoint(end.point);
  const path = simplifyPath(removeConsecutiveDuplicates(snapped), 0);
  if (path.length < 2) {
    throw new Error('切割路径过短，请从边缘画到边缘');
  }

  let pathLength = 0;
  for (let index = 0; index < path.length - 1; index += 1) {
    pathLength += distance(path[index], path[index + 1]);
  }
  if (pathLength < diagonal * MIN_CUT_LENGTH_RATIO || samePoint(path[0], path[path.length - 1])) {
    throw new Error('切割路径过短或两个端点重合');
  }
  if (start.edgeIndex === end.edgeIndex) {
    throw new Error('切割线两端不能位于同一条边界边');
  }
  if (hasSelfIntersection(path)) {
    throw new Error('切割线不能自交');
  }
  assertPathInside(path, polygon);

  const attachments: Array<BoundaryPoint & { cut: 0 | 1 }> = [
    { ...start, cut: 0 },
    { ...end, cut: 1 },
  ];
  const entries: BoundaryEntry[] = [];
  for (let edgeIndex = 0; edgeIndex < polygon.length; edgeIndex += 1) {
    entries.push({ point: clonePoint(polygon[edgeIndex]) });
    for (const attachment of attachments.filter((item) => item.edgeIndex === edgeIndex)) {
      entries.push({ point: clonePoint(attachment.point), cut: attachment.cut });
    }
  }

  const startIndex = entries.findIndex((entry) => entry.cut === 0);
  const endIndex = entries.findIndex((entry) => entry.cut === 1);
  if (startIndex < 0 || endIndex < 0) {
    throw new Error('无法定位切割端点');
  }

  const interior = path.slice(1, -1);
  const pointsA = normalizePolygon([
    ...boundaryChain(entries, startIndex, endIndex),
    ...interior.slice().reverse(),
  ]);
  const pointsB = normalizePolygon([
    ...boundaryChain(entries, endIndex, startIndex),
    ...interior,
  ]);
  if (!isSimplePolygon(pointsA) || !isSimplePolygon(pointsB)) {
    throw new Error('切割未能生成两个有效简单多边形');
  }

  const originalArea = Math.abs(polygonArea(polygon));
  const areaA = Math.abs(polygonArea(pointsA));
  const areaB = Math.abs(polygonArea(pointsB));
  if (Math.min(areaA, areaB) < originalArea * MIN_FRAGMENT_AREA_RATIO) {
    throw new Error('切割会产生过小的碎片');
  }
  if (Math.abs(areaA + areaB - originalArea) > originalArea * 1e-7) {
    throw new Error('切割后面积不守恒');
  }

  return {
    regions: [
      { id: childIdA, points: pointsA },
      { id: childIdB, points: pointsB },
    ],
  };
}
