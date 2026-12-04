import { expect, test, type Page } from '@playwright/test';
import { NPCS } from '../src/data/npcs';
import { isSkirtRegion } from '../src/data/garment';
import { polygonArea, bounds } from '../src/features/cutting/geometry';
import { regionPole } from '../src/features/labels/textLayout';
import type { GameState, Point, Region } from '../src/types';

async function readState(page: Page): Promise<GameState> {
  return page.evaluate(() => {
    const key = Object.keys(localStorage).find((item) => item.startsWith('label-atelier:'));
    if (!key) throw new Error('尚未写入本地存档');
    return JSON.parse(localStorage.getItem(key)!).state as GameState;
  });
}

function longestChord(region: Region): { start: Point; end: Point; pole: Point } {
  const pole = regionPole(region);
  const box = bounds(region.points);
  const vertical = box.maxX - box.minX >= box.maxY - box.minY;
  const fixed = vertical ? pole.x : pole.y;
  const intersections: number[] = [];
  region.points.forEach((a, index) => {
    const b = region.points[(index + 1) % region.points.length];
    const av = vertical ? a.x : a.y;
    const bv = vertical ? b.x : b.y;
    if ((av > fixed) === (bv > fixed)) return;
    const t = (fixed - av) / (bv - av);
    intersections.push(vertical ? a.y + t * (b.y - a.y) : a.x + t * (b.x - a.x));
  });
  intersections.sort((a, b) => a - b);
  let best: [number, number] | null = null;
  for (let index = 0; index + 1 < intersections.length; index += 2) {
    const pair: [number, number] = [intersections[index], intersections[index + 1]];
    if (!best || pair[1] - pair[0] > best[1] - best[0]) best = pair;
  }
  if (!best) throw new Error(`无法为区域 ${region.id} 找到测试弦线`);
  return {
    pole,
    start: vertical ? { x: fixed, y: best[0] } : { x: best[0], y: fixed },
    end: vertical ? { x: fixed, y: best[1] } : { x: best[1], y: fixed },
  };
}

async function toScreen(page: Page, points: Point[]): Promise<Point[]> {
  return page.evaluate((input) => {
    const svg = document.querySelector('.garment-workbench .garment-svg') as SVGSVGElement;
    const matrix = svg.getScreenCTM();
    if (!matrix) throw new Error('衣服画布尚未就绪');
    return input.map((point) => {
      const result = new DOMPoint(point.x, point.y).matrixTransform(matrix);
      return { x: result.x, y: result.y };
    });
  }, points);
}

async function cutAllRegions(page: Page) {
  for (let count = 1; count < 20; count += 1) {
    const state = await readState(page);
    const regions = state.run!.draft!.regions;
    const largest = [...regions].sort((a, b) => Math.abs(polygonArea(b.points)) - Math.abs(polygonArea(a.points)))[0];
    const chord = longestChord(largest);
    const [pole, start, end] = await toScreen(page, [chord.pole, chord.start, chord.end]);
    await page.mouse.click(pole.x, pole.y);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 9 });
    await page.mouse.up();
    await expect(page.locator('.region-counter strong')).toHaveText(String(count + 1));
  }
  await expect(page.locator('.garment-region')).toHaveCount(20);
}

async function placeAllTags(page: Page, conflictTagIds?: [string, string]) {
  const state = await readState(page);
  const { regions } = state.run!.draft!;
  const tagIds = state.run!.selectedTagIds;
  let assignments: Array<[Region, string]> = regions.map((region, index) => [region, tagIds[index]]);
  if (conflictTagIds) {
    if (!conflictTagIds.every((id) => tagIds.includes(id))) throw new Error('本轮未选择测试所需的冲突标签');
    const skirt = regions.filter(isSkirtRegion);
    if (skirt.length < 2) throw new Error('需要至少两个裙摆区域测试矛盾花边');
    const remainingRegions = regions.filter((region) => !skirt.slice(0, 2).includes(region));
    const remainingTags = tagIds.filter((id) => !conflictTagIds.includes(id));
    assignments = [
      [skirt[0], conflictTagIds[0]],
      [skirt[1], conflictTagIds[1]],
      ...remainingRegions.map((region, index) => [region, remainingTags[index]] as [Region, string]),
    ];
  }
  for (let index = 0; index < assignments.length; index += 1) {
    const [region, tagId] = assignments[index];
    await page.locator(`[data-tag-id="${tagId}"]`).click();
    const [screen] = await toScreen(page, [regionPole(region)]);
    await page.mouse.click(screen.x, screen.y);
    await expect(page.locator('.region-counter strong')).toHaveText(String(index + 1));
  }
}

async function completeVisit(page: Page, npcIndex: number, conflictTagIds?: [string, string]) {
  await page.goto('/');
  await page.locator('.npc-card').nth(npcIndex).getByRole('button', { name: /接受请柬/ }).click();
  const appearance = page.locator('.impression-word');
  await expect(appearance).toHaveCount(12);
  for (let index = 0; index < 5; index += 1) await appearance.nth(index).click();
  await page.getByRole('button', { name: /记下第一印象/ }).click();

  for (let chapter = 0; chapter < 3; chapter += 1) {
    await page.locator('.dialogue-options button').first().click();
    await page.locator('.observation-marker').nth(0).click();
    await page.locator('.observation-marker').nth(1).click();
    const candidates = page.locator('.candidate-tag');
    await expect(candidates).toHaveCount(8);
    for (let index = 0; index < 5; index += 1) await candidates.nth(index).click();
    await page.locator('.chapter-complete').click();
  }

  await expect(page.getByRole('heading', { name: '自由剪裁' })).toBeVisible();
  await cutAllRegions(page);
  await page.getByRole('button', { name: /锁定版型/ }).click();
  await placeAllTags(page, conflictTagIds);
  if (conflictTagIds) await expect(page.locator('.conflict-preview')).toBeVisible();
  const atelierCapture = test.info().outputPath(`atelier-${npcIndex}.png`);
  await page.screenshot({ path: atelierCapture, fullPage: true });
  await test.info().attach(`atelier-${npcIndex}`, { path: atelierCapture, contentType: 'image/png' });
  await page.getByRole('button', { name: /弧形/ }).click();
  await expect(page.locator('.garment-region')).toHaveCount(20);
  await page.getByRole('button', { name: /完成定型/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: /确认定型/ }).click();
  await expect(page.locator('.discovery-line')).toContainText(NPCS[npcIndex].name);
  await expect(page.locator('.discovery-line')).toContainText('隐藏的一面');
  await expect(page.locator('.result-garment-wrap .garment-region')).toHaveCount(20);
  if (conflictTagIds) await expect(page.locator('.result-garment-wrap .conflict-lace')).toBeVisible();
  await expect(page.locator('.result-garment-wrap')).toHaveCSS('opacity', '1');
  const resultCapture = test.info().outputPath(`result-${npcIndex}.png`);
  await page.screenshot({ path: resultCapture, fullPage: true });
  await test.info().attach(`result-${npcIndex}`, { path: resultCapture, contentType: 'image/png' });
}

test('桌面端：首位贵族完整走访、19 刀、20 标签、定型、刷新与档案', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await completeVisit(page, 0, ['lann-identity-noble-son', 'lann-identity-commoner-ally']);
  await page.reload();
  await expect(page.locator('.discovery-line')).toContainText(NPCS[0].name);
  await page.getByRole('button', { name: '查看作品档案' }).click();
  await expect(page.locator('.archive-garment .garment-region')).toHaveCount(20);
  await expect(page.locator('.readonly-stamp')).toContainText('已定型');
  await page.getByRole('button', { name: /返回/ }).first().click();
  await page.locator('.npc-card').nth(0).getByRole('button', { name: /接受请柬/ }).click();
  await expect(page.locator('.impression-word[aria-pressed="true"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('手机端：第二位贵族完整流程且无横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await completeVisit(page, 1);
  const dimensions = await page.evaluate(() => {
    const visual = document.querySelector('.result-visual')!.getBoundingClientRect();
    const story = document.querySelector('.result-story')!.getBoundingClientRect();
    const reaction = document.querySelector('.result-reaction')!.getBoundingClientRect();
    return {
      width: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
      visualBottom: visual.bottom + window.scrollY,
      storyTop: story.top + window.scrollY,
      reactionTop: reaction.top + window.scrollY,
    };
  });
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.width + 1);
  expect(dimensions.storyTop).toBeGreaterThanOrEqual(dimensions.visualBottom - 1);
  expect(dimensions.reactionTop).toBeGreaterThanOrEqual(dimensions.storyTop);
  await page.getByRole('button', { name: '查看作品档案' }).click();
  await expect(page.locator('.archive-story h2')).toBeVisible();
  expect(errors).toEqual([]);
});
