import { isSkirtRegion } from '../data/garment';
import { TAG_MAX_CHARS } from './tags';
import type {
  Category,
  ConflictResult,
  GarmentDraft,
  GameState,
  InvestigationCategory,
  NpcDefinition,
  TagDefinition,
  VisitRun,
} from '../types';

export const CATEGORY_LABELS: Record<Category, string> = {
  appearance: '外貌',
  personality: '性格',
  identity: '身份',
  hobby: '爱好',
};

export const CHAPTER_CATEGORIES: InvestigationCategory[] = ['personality', 'identity', 'hobby'];

export function getNpcTags(npc: NpcDefinition): TagDefinition[] {
  return [...npc.appearanceCandidates, ...npc.chapters.flatMap((chapter) => chapter.candidateTags)];
}

export function findTag(npc: NpcDefinition, tagId: string): TagDefinition | undefined {
  return getNpcTags(npc).find((tag) => tag.id === tagId);
}

export function selectedTags(npc: NpcDefinition, run: VisitRun): TagDefinition[] {
  return run.selectedTagIds.map((id) => findTag(npc, id)).filter((tag): tag is TagDefinition => Boolean(tag));
}

export function selectedCount(run: VisitRun, npc: NpcDefinition, category: Category): number {
  return selectedTags(npc, run).filter((tag) => tag.category === category).length;
}

export function canCompleteChapter(run: VisitRun, npc: NpcDefinition): boolean {
  const chapter = npc.chapters[run.chapterIndex];
  return Boolean(chapter && selectedCount(run, npc, chapter.category) === 5);
}

export function canFinalize(draft: GarmentDraft | null): boolean {
  if (!draft || draft.regions.length !== 20) return false;
  const regionIds = new Set(draft.regions.map((region) => region.id));
  const placements = Object.entries(draft.placements);
  if (placements.length !== 20) return false;
  const tagIds = placements.map(([, placement]) => placement.tagId);
  return (
    new Set(tagIds).size === 20 &&
    placements.every(([regionId]) => regionIds.has(regionId))
  );
}

export function detectConflict(npc: NpcDefinition, draft: GarmentDraft): ConflictResult | null {
  const tagRegions = new Map<string, string>();
  Object.entries(draft.placements).forEach(([regionId, placement]) => {
    tagRegions.set(placement.tagId, regionId);
  });

  const matches = npc.conflicts.flatMap((conflict) => {
    const [tagA, tagB] = conflict.tagIds;
    const regionA = tagRegions.get(tagA);
    const regionB = tagRegions.get(tagB);
    if (!regionA || !regionB) return [];
    const skirtA = draft.regions.find((region) => region.id === regionA);
    const skirtB = draft.regions.find((region) => region.id === regionB);
    if (!skirtA || !skirtB || !isSkirtRegion(skirtA) || !isSkirtRegion(skirtB)) return [];
    const indexA = draft.placementOrder.indexOf(regionA);
    const indexB = draft.placementOrder.indexOf(regionB);
    const safeA = indexA < 0 ? Number.MAX_SAFE_INTEGER : indexA;
    const safeB = indexB < 0 ? Number.MAX_SAFE_INTEGER : indexB;
    return [{
      conflictId: conflict.id,
      tagIds: conflict.tagIds,
      laceText: conflict.laceText,
      hiddenSide: conflict.hiddenSide,
      reaction: conflict.reaction,
      formedAt: Math.max(safeA, safeB),
    }];
  });

  matches.sort((a, b) => a.formedAt - b.formedAt || a.conflictId.localeCompare(b.conflictId));
  const first = matches[0];
  if (!first) return null;
  return {
    conflictId: first.conflictId,
    tagIds: first.tagIds,
    laceText: first.laceText,
    hiddenSide: first.hiddenSide,
    reaction: first.reaction,
  };
}

export function validateNpcContent(npc: NpcDefinition): string[] {
  const errors: string[] = [];
  const tags = getNpcTags(npc);
  const ids = tags.map((tag) => tag.id);
  if (npc.appearanceCandidates.length < 5) errors.push(`${npc.name}的外貌候选不足 5 个`);
  if (new Set(ids).size !== ids.length) errors.push(`${npc.name}存在重复标签 ID`);
  tags.forEach((tag) => {
    if (!tag.text.trim() || !/[\u3400-\u9fff]/.test(tag.text)) errors.push(`标签 ${tag.id} 不是有效中文`);
    if (Array.from(tag.text).length > TAG_MAX_CHARS) errors.push(`标签 ${tag.id} 超过 ${TAG_MAX_CHARS} 个字`);
  });
  npc.chapters.forEach((chapter) => {
    if (chapter.candidateTags.length !== 8) errors.push(`${chapter.id}应有 8 个候选标签`);
    if (chapter.candidateTags.some((tag) => tag.category !== chapter.category)) {
      errors.push(`${chapter.id}包含错误类别的标签`);
    }
    const revealed = new Set<string>();
    chapter.options.forEach((option) => option.revealTagIds.forEach((id) => revealed.add(id)));
    chapter.observations.forEach((observation) => observation.revealTagIds.forEach((id) => revealed.add(id)));
    chapter.candidateTags.forEach((tag) => {
      if (!revealed.has(tag.id)) errors.push(`${tag.id}无法通过走访解锁`);
    });
  });
  npc.conflicts.forEach((conflict) => {
    if (conflict.tagIds.some((id) => !ids.includes(id))) errors.push(`${conflict.id}引用了不存在的标签`);
  });
  return errors;
}

export function isPlayablePhase(state: GameState): boolean {
  return Boolean(state.run) && !['title', 'archive', 'result'].includes(state.phase);
}
