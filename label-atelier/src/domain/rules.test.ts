import { describe, expect, it } from 'vitest';
import { NPCS } from '../data/npcs';
import type { GarmentDraft, Region } from '../types';
import { canFinalize, detectConflict, getNpcTags, validateNpcContent } from './rules';

function rectangle(id: string, index: number, y: number): Region {
  const x = index * 20;
  return {
    id,
    points: [
      { x, y },
      { x: x + 10, y },
      { x: x + 10, y: y + 10 },
      { x, y: y + 10 },
    ],
  };
}

function makeRegions(count: number, y = 100): Region[] {
  return Array.from({ length: count }, (_, index) => rectangle(`region-${index}`, index, y));
}

function makeDraft(regionCount = 20, tagIds: string[] = []): GarmentDraft {
  return {
    regions: makeRegions(regionCount),
    nextRegionId: regionCount,
    history: [],
    placements: Object.fromEntries(
      tagIds.map((tagId, index) => [`region-${index}`, { tagId, mode: 'stretch' }]),
    ),
    placementOrder: tagIds.map((_, index) => `region-${index}`),
  };
}

function placedDraft(regions: Region[], tagIds: string[], placementOrder?: string[]): GarmentDraft {
  return {
    regions,
    nextRegionId: regions.length,
    history: [],
    placements: Object.fromEntries(
      tagIds.map((tagId, index) => [regions[index].id, { tagId, mode: 'stretch' }]),
    ),
    placementOrder: placementOrder ?? regions.map((region) => region.id),
  };
}

describe('NPCS 内容完整性', () => {
  for (const npc of NPCS) {
    it(`${npc.name}有足够外貌候选、三章各 8 个候选且冲突引用有效`, () => {
      expect(npc.appearanceCandidates.length).toBeGreaterThanOrEqual(5);
      expect(npc.chapters).toHaveLength(3);
      for (const chapter of npc.chapters) {
        expect(chapter.candidateTags, chapter.id).toHaveLength(8);
      }

      const knownTagIds = new Set(getNpcTags(npc).map((tag) => tag.id));
      for (const conflict of npc.conflicts) {
        for (const tagId of conflict.tagIds) {
          expect(knownTagIds.has(tagId), `${conflict.id} 引用了 ${tagId}`).toBe(true);
        }
      }
      expect(validateNpcContent(npc)).toEqual([]);
    });
  }

  it('所有标签都不超过四个字', () => {
    for (const npc of NPCS) {
      for (const tag of getNpcTags(npc)) {
        expect(Array.from(tag.text).length, `${npc.id} / ${tag.id}「${tag.text}」`).toBeLessThanOrEqual(4);
      }
    }
  });
});

describe('canFinalize', () => {
  const tagIds = Array.from({ length: 20 }, (_, index) => `tag-${index}`);

  it('只接受 20 个区域中 20 枚互不重复且引用有效区域的标签', () => {
    expect(canFinalize(makeDraft(20, tagIds))).toBe(true);

    expect(canFinalize(null)).toBe(false);
    expect(canFinalize(makeDraft(19, tagIds.slice(0, 19)))).toBe(false);
    expect(canFinalize(makeDraft(20, tagIds.slice(0, 19)))).toBe(false);
    expect(canFinalize(makeDraft(20, [...tagIds.slice(0, 19), tagIds[0]]))).toBe(false);

    const danglingRegion = makeDraft(20, tagIds);
    danglingRegion.placements = Object.fromEntries(
      Object.entries(danglingRegion.placements).map(([regionId, placement], index) => [
        index === 19 ? 'missing-region' : regionId,
        placement,
      ]),
    );
    expect(canFinalize(danglingRegion)).toBe(false);
  });
});

describe('detectConflict', () => {
  const npc = NPCS[0];
  const firstConflict = npc.conflicts[0];
  const secondConflict = npc.conflicts[1];

  it('冲突对的两枚标签都位于裙摆时才触发', () => {
    const skirtRegions = [
      rectangle('region-a', 0, 450),
      rectangle('region-b', 1, 460),
    ];
    expect(detectConflict(npc, placedDraft(skirtRegions, [...firstConflict.tagIds]))).toEqual({
      conflictId: firstConflict.id,
      tagIds: firstConflict.tagIds,
      laceText: firstConflict.laceText,
      hiddenSide: firstConflict.hiddenSide,
      reaction: firstConflict.reaction,
    });

    for (const [yA, yB] of [
      [100, 450],
      [450, 100],
      [100, 100],
    ]) {
      const regions = [rectangle('region-a', 0, yA), rectangle('region-b', 1, yB)];
      expect(detectConflict(npc, placedDraft(regions, [...firstConflict.tagIds]))).toBeNull();
    }

    expect(
      detectConflict(npc, placedDraft([skirtRegions[0]], [firstConflict.tagIds[0]])),
    ).toBeNull();
  });

  it('多组冲突只返回最早形成的一组，并在形成次序相同时稳定择优', () => {
    const regions = Array.from({ length: 4 }, (_, index) =>
      rectangle(`region-${index}`, index, 450),
    );
    const tagIds = [...firstConflict.tagIds, ...secondConflict.tagIds];
    const draft = placedDraft(regions, tagIds, [
      'region-2',
      'region-3',
      'region-0',
      'region-1',
    ]);

    const result = detectConflict(npc, draft);
    expect(result).toEqual({
      conflictId: secondConflict.id,
      tagIds: secondConflict.tagIds,
      laceText: secondConflict.laceText,
      hiddenSide: secondConflict.hiddenSide,
      reaction: secondConflict.reaction,
    });
    expect(detectConflict(npc, draft)).toEqual(result);

    const tiedDraft = placedDraft(regions, tagIds, []);
    const expectedTieWinner = [firstConflict.id, secondConflict.id].sort((a, b) =>
      a.localeCompare(b),
    )[0];
    expect(detectConflict(npc, tiedDraft)?.conflictId).toBe(expectedTieWinner);
  });
});
