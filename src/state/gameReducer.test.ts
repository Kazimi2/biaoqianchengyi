import { describe, expect, it } from 'vitest';
import { NPCS } from '../data/npcs';
import type { GameState, GarmentDraft, Region } from '../types';
import { gameReducer, initialState, type GameAction } from './gameReducer';

const npc = NPCS[0];

function freshState(): GameState {
  return { ...initialState, archive: [] };
}

function startVisit(): GameState {
  return gameReducer(freshState(), {
    type: 'START_VISIT',
    npcId: npc.id,
    visitId: 'visit-test',
    seed: 42,
  });
}

function confirmAppearance(state: GameState): GameState {
  let next = state;
  for (const tag of npc.appearanceCandidates.slice(0, 5)) {
    next = gameReducer(next, { type: 'TOGGLE_APPEARANCE', tagId: tag.id });
  }
  return gameReducer(next, { type: 'CONFIRM_APPEARANCE' });
}

function reachCutting(): GameState {
  let state = confirmAppearance(startVisit());
  for (const chapter of npc.chapters) {
    state = gameReducer(state, {
      type: 'CHOOSE_DIALOGUE',
      chapterId: chapter.id,
      optionId: chapter.options[0].id,
    });
    for (const observation of chapter.observations) {
      state = gameReducer(state, {
        type: 'OBSERVE',
        chapterId: chapter.id,
        observationId: observation.id,
      });
    }
    for (const tag of chapter.candidateTags.slice(0, 5)) {
      state = gameReducer(state, { type: 'TOGGLE_INVESTIGATION_TAG', tagId: tag.id });
    }
    state = gameReducer(state, { type: 'COMPLETE_CHAPTER' });
  }
  return state;
}

function makeRegions(count: number): Region[] {
  return Array.from({ length: count }, (_, index) => {
    const x = index * 20;
    return {
      id: `region-${index}`,
      points: [
        { x, y: 100 },
        { x: x + 10, y: 100 },
        { x: x + 10, y: 110 },
        { x, y: 110 },
      ],
    };
  });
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

function placementState(draft: GarmentDraft): GameState {
  const cutting = reachCutting();
  return {
    ...cutting,
    phase: 'placement',
    run: { ...cutting.run!, draft },
    notice: null,
  };
}

describe('完整走访流程', () => {
  it('从 START_VISIT 恰选 5 个外貌标签，逐章互动并各选 5 个标签后进入 cutting', () => {
    let state = startVisit();
    expect(state.phase).toBe('first-impression');
    expect(state.run).toMatchObject({
      id: 'visit-test',
      npcId: npc.id,
      seed: 42,
      chapterIndex: 0,
      selectedTagIds: [],
      revealedTagIds: [],
      draft: null,
    });
    expect(state.run?.appearanceCandidateIds).toHaveLength(npc.appearanceCandidates.length);
    expect(new Set(state.run?.appearanceCandidateIds).size).toBe(npc.appearanceCandidates.length);

    for (const tag of npc.appearanceCandidates.slice(0, 4)) {
      state = gameReducer(state, { type: 'TOGGLE_APPEARANCE', tagId: tag.id });
    }
    const tooEarly = gameReducer(state, { type: 'CONFIRM_APPEARANCE' });
    expect(tooEarly.phase).toBe('first-impression');
    expect(tooEarly.notice).toContain('恰好挑选 5 个外貌标签');

    state = gameReducer(state, {
      type: 'TOGGLE_APPEARANCE',
      tagId: npc.appearanceCandidates[4].id,
    });
    const sixthTag = gameReducer(state, {
      type: 'TOGGLE_APPEARANCE',
      tagId: npc.appearanceCandidates[5].id,
    });
    expect(sixthTag.run?.selectedTagIds).toHaveLength(5);
    expect(sixthTag.run?.selectedTagIds).not.toContain(npc.appearanceCandidates[5].id);
    expect(sixthTag.notice).toContain('只保留 5 个外貌标签');

    state = gameReducer(state, { type: 'CONFIRM_APPEARANCE' });
    expect(state.phase).toBe('investigation');

    npc.chapters.forEach((chapter, chapterIndex) => {
      expect(state.run?.chapterIndex).toBe(chapterIndex);
      const option = chapter.options[0];
      state = gameReducer(state, {
        type: 'CHOOSE_DIALOGUE',
        chapterId: chapter.id,
        optionId: option.id,
      });
      expect(state.run?.chosenOptionIds[chapter.id]).toBe(option.id);

      for (const observation of chapter.observations) {
        state = gameReducer(state, {
          type: 'OBSERVE',
          chapterId: chapter.id,
          observationId: observation.id,
        });
      }
      expect(state.run?.observedIds).toEqual(
        expect.arrayContaining(chapter.observations.map((observation) => observation.id)),
      );
      expect(
        chapter.candidateTags.every((tag) => state.run?.revealedTagIds.includes(tag.id)),
      ).toBe(true);

      for (const tag of chapter.candidateTags.slice(0, 4)) {
        state = gameReducer(state, { type: 'TOGGLE_INVESTIGATION_TAG', tagId: tag.id });
      }
      const incomplete = gameReducer(state, { type: 'COMPLETE_CHAPTER' });
      expect(incomplete.phase).toBe('investigation');
      expect(incomplete.run?.chapterIndex).toBe(chapterIndex);
      expect(incomplete.notice).toContain('保留 5 个标签');

      state = gameReducer(state, {
        type: 'TOGGLE_INVESTIGATION_TAG',
        tagId: chapter.candidateTags[4].id,
      });
      state = gameReducer(state, { type: 'COMPLETE_CHAPTER' });
      if (chapterIndex < npc.chapters.length - 1) {
        expect(state.phase).toBe('investigation');
        expect(state.run?.chapterIndex).toBe(chapterIndex + 1);
      }
    });

    expect(state.phase).toBe('cutting');
    expect(state.run?.selectedTagIds).toHaveLength(20);
    expect(new Set(state.run?.selectedTagIds).size).toBe(20);
    expect(state.run?.draft?.regions).toHaveLength(1);
    expect(state.run?.draft?.placements).toEqual({});
  });
});

describe('标签使用边界', () => {
  it('不能选择未揭示的标签或已经揭示但不属于当前章节的标签', () => {
    const state = confirmAppearance(startVisit());
    const firstChapter = npc.chapters[0];
    const unrevealedTag = firstChapter.candidateTags[7];
    const unrevealedResult = gameReducer(state, {
      type: 'TOGGLE_INVESTIGATION_TAG',
      tagId: unrevealedTag.id,
    });
    expect(unrevealedResult).toBe(state);
    expect(unrevealedResult.run?.selectedTagIds).toHaveLength(5);

    const revealed = gameReducer(state, {
      type: 'CHOOSE_DIALOGUE',
      chapterId: firstChapter.id,
      optionId: firstChapter.options[0].id,
    });
    const revealedTag = firstChapter.options[0].revealTagIds[0];
    expect(revealed.run?.revealedTagIds).toContain(revealedTag);

    const nextChapterState: GameState = {
      ...revealed,
      run: { ...revealed.run!, chapterIndex: 1 },
    };
    const wrongChapterResult = gameReducer(nextChapterState, {
      type: 'TOGGLE_INVESTIGATION_TAG',
      tagId: revealedTag,
    });
    expect(wrongChapterResult).toBe(nextChapterState);
    expect(wrongChapterResult.run?.selectedTagIds).toHaveLength(5);
  });

  it('排版时不能使用本次未选中的标签或其他 NPC 的标签', () => {
    const invalidTagIds = [npc.appearanceCandidates[5].id, NPCS[1].appearanceCandidates[0].id];
    for (const tagId of invalidTagIds) {
      const state = placementState(makeDraft());
      const result = gameReducer(state, {
        type: 'PLACE_TAG',
        regionId: 'region-0',
        tagId,
      });
      expect(result.phase).toBe('placement');
      expect(result.run?.draft?.placements).toEqual({});
      expect(result.notice).toBe('这枚标签不属于本次走访。');
    }
  });
});

describe('FINALIZE 与定型后的结果保护', () => {
  it('区域数、标签数、标签唯一性或区域引用不满足条件时不能定型', () => {
    const selectedTagIds = reachCutting().run!.selectedTagIds;
    const duplicateTags = makeDraft(20, [...selectedTagIds.slice(0, 19), selectedTagIds[0]]);
    const danglingRegion = makeDraft(20, selectedTagIds);
    danglingRegion.placements = Object.fromEntries(
      Object.entries(danglingRegion.placements).map(([regionId, placement], index) => [
        index === 19 ? 'missing-region' : regionId,
        placement,
      ]),
    );

    const invalidDrafts = [
      makeDraft(19, selectedTagIds.slice(0, 19)),
      makeDraft(20, selectedTagIds.slice(0, 19)),
      duplicateTags,
      danglingRegion,
    ];
    for (const draft of invalidDrafts) {
      const state = placementState(draft);
      const result = gameReducer(state, {
        type: 'FINALIZE',
        recordId: 'should-not-exist',
        createdAt: '2026-01-01T00:00:00.000Z',
      });
      expect(result.phase).toBe('placement');
      expect(result.activeResult).toBeNull();
      expect(result.archive).toEqual([]);
      expect(result.notice).toContain('20 个区域各放入一枚不同的标签');
    }
  });

  it('20 区 20 枚不同标签可以定型，之后 PLACE、REMOVE、CUT 均不改变结果和档案', () => {
    const cutting = reachCutting();
    const selectedTagIds = cutting.run!.selectedTagIds;
    const readyToPlace: GameState = {
      ...cutting,
      run: { ...cutting.run!, draft: makeDraft(20, selectedTagIds) },
    };
    const placement = gameReducer(readyToPlace, { type: 'ENTER_PLACEMENT' });
    expect(placement.phase).toBe('placement');

    const finalized = gameReducer(placement, {
      type: 'FINALIZE',
      recordId: 'record-test',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    expect(finalized.phase).toBe('result');
    expect(finalized.activeResult).toMatchObject({
      id: 'record-test',
      visitId: 'visit-test',
      npcId: npc.id,
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    expect(finalized.activeResult?.tags).toHaveLength(20);
    expect(finalized.activeResult?.regions).toHaveLength(20);
    expect(Object.keys(finalized.activeResult?.placements ?? {})).toHaveLength(20);
    expect(finalized.archive).toEqual([finalized.activeResult]);

    const activeResultSnapshot = structuredClone(finalized.activeResult);
    const archiveSnapshot = structuredClone(finalized.archive);
    const actions: GameAction[] = [
      {
        type: 'PLACE_TAG',
        regionId: 'region-0',
        tagId: selectedTagIds[1],
      },
      { type: 'REMOVE_TAG', regionId: 'region-0' },
      {
        type: 'CUT_REGION',
        regionId: 'region-0',
        path: [
          { x: 0, y: 100 },
          { x: 10, y: 110 },
        ],
      },
    ];

    for (const action of actions) {
      const result = gameReducer(finalized, action);
      expect(result).toBe(finalized);
      expect(result.activeResult).toBe(finalized.activeResult);
      expect(result.archive).toBe(finalized.archive);
      expect(result.activeResult).toEqual(activeResultSnapshot);
      expect(result.archive).toEqual(archiveSnapshot);
    }
  });

  it('只留文字的显示偏好会随定型作品写入档案', () => {
    const cutting = reachCutting();
    const placement = placementState(makeDraft(20, cutting.run!.selectedTagIds));
    const textOnly = gameReducer(placement, { type: 'TOGGLE_HIDE_GARMENT' });
    expect(textOnly.run?.draft?.hideGarment).toBe(true);

    const finalized = gameReducer(textOnly, {
      type: 'FINALIZE',
      recordId: 'record-text-only',
      createdAt: '2026-01-01T00:00:00.000Z',
    });
    expect(finalized.activeResult?.hideGarment).toBe(true);
    expect(finalized.archive[0].hideGarment).toBe(true);
  });
});
