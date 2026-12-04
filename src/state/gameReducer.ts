import { createInitialDraft } from '../data/garment';
import { getNpc } from '../data/npcs';
import { splitRegion } from '../features/cutting/geometry';
import { canCompleteChapter, canFinalize, detectConflict, findTag, selectedCount } from '../domain/rules';
import type { GameState, GarmentRecord, Point, TextMode, VisitRun } from '../types';
import { initialState } from './persistence';

export type GameAction =
  | { type: 'START_VISIT'; npcId: string; visitId: string; seed: number }
  | { type: 'TOGGLE_APPEARANCE'; tagId: string }
  | { type: 'CONFIRM_APPEARANCE' }
  | { type: 'CHOOSE_DIALOGUE'; chapterId: string; optionId: string }
  | { type: 'OBSERVE'; chapterId: string; observationId: string }
  | { type: 'TOGGLE_INVESTIGATION_TAG'; tagId: string }
  | { type: 'COMPLETE_CHAPTER' }
  | { type: 'CUT_REGION'; regionId: string; path: Point[] }
  | { type: 'UNDO_CUT' }
  | { type: 'ENTER_PLACEMENT' }
  | { type: 'PLACE_TAG'; regionId: string; tagId: string }
  | { type: 'REMOVE_TAG'; regionId: string }
  | { type: 'SET_TEXT_MODE'; regionId: string; mode: TextMode }
  | { type: 'SET_PLACEMENT_COLOR'; regionId: string; color: string | null }
  | { type: 'TOGGLE_HIDE_GARMENT' }
  | { type: 'FINALIZE'; recordId: string; createdAt: string }
  | { type: 'OPEN_ARCHIVE' }
  | { type: 'CLOSE_ARCHIVE' }
  | { type: 'RETURN_TITLE' }
  | { type: 'DISMISS_NOTICE' };

function shuffled(ids: string[], seed: number): string[] {
  const result = [...ids];
  let value = seed >>> 0;
  const random = () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let index = result.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

function notice(state: GameState, message: string): GameState {
  return { ...state, notice: message };
}

function updateRun(state: GameState, update: (run: VisitRun) => VisitRun): GameState {
  if (!state.run) return notice(state, '请先选择一位贵族开始走访。');
  return { ...state, run: update(state.run), notice: null };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'START_VISIT': {
      const npc = getNpc(action.npcId);
      if (!npc) return notice(state, '这位贵族暂时不在访客名册中。');
      const run: VisitRun = {
        id: action.visitId,
        npcId: npc.id,
        seed: action.seed,
        chapterIndex: 0,
        appearanceCandidateIds: shuffled(npc.appearanceCandidates.map((tag) => tag.id), action.seed),
        revealedTagIds: [],
        selectedTagIds: [],
        chosenOptionIds: {},
        observedIds: [],
        dialogue: [{ id: `${action.visitId}-greeting`, speaker: 'npc', text: npc.greeting }],
        draft: null,
      };
      return { ...state, phase: 'first-impression', run, activeResult: null, notice: null };
    }
    case 'TOGGLE_APPEARANCE': {
      if (state.phase !== 'first-impression' || !state.run) return state;
      const npc = getNpc(state.run.npcId);
      if (!npc || !state.run.appearanceCandidateIds.includes(action.tagId)) return state;
      const selected = state.run.selectedTagIds.includes(action.tagId);
      if (!selected && selectedCount(state.run, npc, 'appearance') >= 5) {
        return notice(state, '第一印象只保留 5 个外貌标签；可先移除一个再选择。');
      }
      return updateRun(state, (run) => ({
        ...run,
        selectedTagIds: selected
          ? run.selectedTagIds.filter((id) => id !== action.tagId)
          : [...run.selectedTagIds, action.tagId],
      }));
    }
    case 'CONFIRM_APPEARANCE': {
      if (state.phase !== 'first-impression' || !state.run) return state;
      const npc = getNpc(state.run.npcId);
      if (!npc || selectedCount(state.run, npc, 'appearance') !== 5) {
        return notice(state, '请从第一印象里恰好挑选 5 个外貌标签。');
      }
      return { ...state, phase: 'investigation', notice: '外貌档案已建立。现在，走进他的日常。' };
    }
    case 'CHOOSE_DIALOGUE': {
      if (state.phase !== 'investigation' || !state.run) return state;
      const npc = getNpc(state.run.npcId);
      const chapter = npc?.chapters[state.run.chapterIndex];
      if (!npc || !chapter || chapter.id !== action.chapterId) return state;
      if (state.run.chosenOptionIds[chapter.id]) return notice(state, '这个话题已经聊过；试试观察房间里的物件。');
      const option = chapter.options.find((item) => item.id === action.optionId);
      if (!option) return state;
      return updateRun(state, (run) => ({
        ...run,
        chosenOptionIds: { ...run.chosenOptionIds, [chapter.id]: option.id },
        revealedTagIds: [...new Set([...run.revealedTagIds, ...option.revealTagIds])],
        dialogue: [
          ...run.dialogue,
          { id: `${run.id}-${option.id}-q`, speaker: 'player', text: option.text },
          { id: `${run.id}-${option.id}-a`, speaker: 'npc', text: option.response },
        ],
      }));
    }
    case 'OBSERVE': {
      if (state.phase !== 'investigation' || !state.run) return state;
      const npc = getNpc(state.run.npcId);
      const chapter = npc?.chapters[state.run.chapterIndex];
      if (!npc || !chapter || chapter.id !== action.chapterId) return state;
      if (state.run.observedIds.includes(action.observationId)) {
        return notice(state, '这个细节已经记入观察笔记。');
      }
      const observation = chapter.observations.find((item) => item.id === action.observationId);
      if (!observation) return state;
      return updateRun(state, (run) => ({
        ...run,
        observedIds: [...run.observedIds, observation.id],
        revealedTagIds: [...new Set([...run.revealedTagIds, ...observation.revealTagIds])],
        dialogue: [
          ...run.dialogue,
          { id: `${run.id}-${observation.id}`, speaker: 'observer', text: `${observation.label}：${observation.description}` },
        ],
      }));
    }
    case 'TOGGLE_INVESTIGATION_TAG': {
      if (state.phase !== 'investigation' || !state.run) return state;
      const npc = getNpc(state.run.npcId);
      const chapter = npc?.chapters[state.run.chapterIndex];
      if (!npc || !chapter || !state.run.revealedTagIds.includes(action.tagId)) return state;
      const tag = findTag(npc, action.tagId);
      if (!tag || tag.category !== chapter.category) return state;
      const selected = state.run.selectedTagIds.includes(action.tagId);
      if (!selected && selectedCount(state.run, npc, chapter.category) >= 5) {
        return notice(state, `本轮只保留 5 个${chapter.category === 'personality' ? '性格' : chapter.category === 'identity' ? '身份' : '爱好'}标签。`);
      }
      return updateRun(state, (run) => ({
        ...run,
        selectedTagIds: selected
          ? run.selectedTagIds.filter((id) => id !== action.tagId)
          : [...run.selectedTagIds, action.tagId],
      }));
    }
    case 'COMPLETE_CHAPTER': {
      if (state.phase !== 'investigation' || !state.run) return state;
      const npc = getNpc(state.run.npcId);
      if (!npc || !canCompleteChapter(state.run, npc)) {
        return notice(state, '先从已发现的候选词中保留 5 个标签。');
      }
      if (state.run.chapterIndex < npc.chapters.length - 1) {
        return updateRun(state, (run) => ({ ...run, chapterIndex: run.chapterIndex + 1 }));
      }
      const next = updateRun(state, (run) => ({ ...run, draft: createInitialDraft() }));
      return { ...next, phase: 'cutting', notice: '20 枚标签已就位。现在，让衣面生长出 20 个区域。' };
    }
    case 'CUT_REGION': {
      if (state.phase !== 'cutting' || !state.run?.draft) return state;
      const draft = state.run.draft;
      if (draft.regions.length >= 20) return notice(state, '20 个区域已经完成，可以进入排版。');
      const parent = draft.regions.find((region) => region.id === action.regionId);
      if (!parent) return notice(state, '请选择一个要切割的区域。');
      try {
        const result = splitRegion(
          parent,
          action.path,
          `region-${draft.nextRegionId}`,
          `region-${draft.nextRegionId + 1}`,
        );
        return updateRun(state, (run) => ({
          ...run,
          draft: {
            ...run.draft!,
            regions: [...draft.regions.filter((region) => region.id !== parent.id), ...result.regions],
            nextRegionId: draft.nextRegionId + 2,
            history: [...draft.history, { regions: draft.regions, nextRegionId: draft.nextRegionId }],
          },
        }));
      } catch (error) {
        return notice(state, error instanceof Error ? error.message : '这条切割线无法成立，请再试一次。');
      }
    }
    case 'UNDO_CUT': {
      if (state.phase !== 'cutting' || !state.run?.draft) return state;
      const draft = state.run.draft;
      const previous = draft.history.at(-1);
      if (!previous) return notice(state, '还没有可以撤销的切割。');
      return updateRun(state, (run) => ({
        ...run,
        draft: {
          ...run.draft!,
          regions: previous.regions,
          nextRegionId: previous.nextRegionId,
          history: draft.history.slice(0, -1),
        },
      }));
    }
    case 'ENTER_PLACEMENT': {
      if (state.phase !== 'cutting' || state.run?.draft?.regions.length !== 20) {
        return notice(state, '需要恰好 20 个区域，才能开始标签排版。');
      }
      return { ...state, phase: 'placement', notice: null };
    }
    case 'PLACE_TAG': {
      if (state.phase !== 'placement' || !state.run?.draft) return state;
      if (!state.run.selectedTagIds.includes(action.tagId)) return notice(state, '这枚标签不属于本次走访。');
      const draft = state.run.draft;
      if (!draft.regions.some((region) => region.id === action.regionId)) return state;
      const sourceEntry = Object.entries(draft.placements).find(([, placement]) => placement.tagId === action.tagId);
      const sourceRegion = sourceEntry?.[0];
      if (sourceRegion === action.regionId) return { ...state, notice: null };
      const target = draft.placements[action.regionId];
      const placements = { ...draft.placements };
      if (sourceRegion) {
        const source = placements[sourceRegion];
        if (target) placements[sourceRegion] = { tagId: target.tagId, mode: source.mode, color: target.color };
        else delete placements[sourceRegion];
      }
      placements[action.regionId] = {
        tagId: action.tagId,
        mode: target?.mode ?? sourceEntry?.[1].mode ?? 'stretch',
        color: sourceEntry?.[1].color,
      };
      const placementOrder = draft.placementOrder.filter((id) => placements[id]);
      if (!placementOrder.includes(action.regionId)) placementOrder.push(action.regionId);
      return updateRun(state, (run) => ({
        ...run,
        draft: { ...run.draft!, placements, placementOrder },
      }));
    }
    case 'REMOVE_TAG': {
      if (state.phase !== 'placement' || !state.run?.draft) return state;
      const placements = { ...state.run.draft.placements };
      delete placements[action.regionId];
      return updateRun(state, (run) => ({
        ...run,
        draft: {
          ...run.draft!,
          placements,
          placementOrder: run.draft!.placementOrder.filter((id) => id !== action.regionId),
        },
      }));
    }
    case 'SET_TEXT_MODE': {
      if (state.phase !== 'placement' || !state.run?.draft) return state;
      const placement = state.run.draft.placements[action.regionId];
      if (!placement) return notice(state, '先在这个区域放入一枚标签。');
      return updateRun(state, (run) => ({
        ...run,
        draft: {
          ...run.draft!,
          placements: {
            ...run.draft!.placements,
            [action.regionId]: { ...placement, mode: action.mode },
          },
        },
      }));
    }
    case 'SET_PLACEMENT_COLOR': {
      if (state.phase !== 'placement' || !state.run?.draft) return state;
      const placement = state.run.draft.placements[action.regionId];
      if (!placement) return notice(state, '先在这个区域放入一枚标签。');
      const next = { ...placement };
      if (action.color) next.color = action.color;
      else delete next.color;
      return updateRun(state, (run) => ({
        ...run,
        draft: {
          ...run.draft!,
          placements: { ...run.draft!.placements, [action.regionId]: next },
        },
      }));
    }
    case 'TOGGLE_HIDE_GARMENT': {
      if (state.phase !== 'placement' || !state.run?.draft) return state;
      return updateRun(state, (run) => ({
        ...run,
        draft: { ...run.draft!, hideGarment: !run.draft!.hideGarment },
      }));
    }
    case 'FINALIZE': {
      if (state.phase !== 'placement' || !state.run || !canFinalize(state.run.draft)) {
        return notice(state, '20 个区域各放入一枚不同的标签后，才能定型。');
      }
      const npc = getNpc(state.run.npcId);
      const draft = state.run.draft!;
      if (!npc) return state;
      const conflict = detectConflict(npc, draft);
      const tags = state.run.selectedTagIds.map((id) => findTag(npc, id)!).filter(Boolean);
      const record: GarmentRecord = {
        id: action.recordId,
        visitId: state.run.id,
        npcId: npc.id,
        npcName: npc.name,
        honorific: npc.honorific,
        createdAt: action.createdAt,
        tags: tags.map((tag) => ({ ...tag })),
        regions: draft.regions.map((region) => ({ ...region, points: region.points.map((point) => ({ ...point })) })),
        placements: Object.fromEntries(Object.entries(draft.placements).map(([id, placement]) => [id, { ...placement }])),
        hideGarment: draft.hideGarment ?? false,
        conflict: conflict ? { ...conflict, tagIds: [...conflict.tagIds] } : null,
        hiddenSide: conflict?.hiddenSide ?? npc.defaultHiddenSide,
        reaction: conflict?.reaction ?? npc.defaultReaction,
      };
      return {
        ...state,
        phase: 'result',
        activeResult: record,
        archive: [record, ...state.archive],
        notice: null,
      };
    }
    case 'OPEN_ARCHIVE':
      return { ...state, phase: 'archive', notice: null };
    case 'CLOSE_ARCHIVE':
      return { ...state, phase: state.activeResult ? 'result' : 'title', notice: null };
    case 'RETURN_TITLE':
      return { ...state, phase: 'title', run: null, activeResult: null, notice: null };
    case 'DISMISS_NOTICE':
      return { ...state, notice: null };
    default:
      return state;
  }
}

export { initialState };
