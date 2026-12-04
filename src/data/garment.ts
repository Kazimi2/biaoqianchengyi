import type { GarmentDraft, Point, Region } from '../types';

export const GARMENT_OUTLINE: Point[] = [
  { x: 150, y: 42 },
  { x: 174, y: 50 },
  { x: 177, y: 68 },
  { x: 200, y: 82 },
  { x: 223, y: 68 },
  { x: 226, y: 50 },
  { x: 250, y: 42 },
  { x: 282, y: 66 },
  { x: 264, y: 118 },
  { x: 246, y: 136 },
  { x: 238, y: 184 },
  { x: 250, y: 214 },
  { x: 286, y: 278 },
  { x: 326, y: 354 },
  { x: 354, y: 448 },
  { x: 364, y: 488 },
  { x: 328, y: 504 },
  { x: 200, y: 516 },
  { x: 72, y: 504 },
  { x: 36, y: 488 },
  { x: 46, y: 448 },
  { x: 74, y: 354 },
  { x: 114, y: 278 },
  { x: 150, y: 214 },
  { x: 162, y: 184 },
  { x: 154, y: 136 },
  { x: 136, y: 118 },
  { x: 118, y: 66 },
];

export const HEM_Y = 400;
export const HEM_PATH = 'M 62 400 Q 200 438 338 400';

export function createInitialDraft(): GarmentDraft {
  return {
    regions: [
      {
        id: 'region-0',
        points: GARMENT_OUTLINE.map((point) => ({ ...point })),
      },
    ],
    nextRegionId: 1,
    history: [],
    placements: {},
    placementOrder: [],
    hideGarment: false,
  };
}

export function isSkirtRegion(region: Region): boolean {
  const representativeY =
    region.points.reduce((total, point) => total + point.y, 0) / region.points.length;

  return representativeY >= HEM_Y;
}
