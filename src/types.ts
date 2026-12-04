export type Category = 'appearance' | 'personality' | 'identity' | 'hobby';
export type InvestigationCategory = Exclude<Category, 'appearance'>;
export type TextMode = 'stretch' | 'vertical' | 'curve';
export type GamePhase =
  | 'title'
  | 'first-impression'
  | 'investigation'
  | 'cutting'
  | 'placement'
  | 'result'
  | 'archive';

export interface Point {
  x: number;
  y: number;
}

export interface TagDefinition {
  id: string;
  text: string;
  category: Category;
  note?: string;
}

export interface DialogueOption {
  id: string;
  text: string;
  response: string;
  revealTagIds: string[];
}

export interface Observation {
  id: string;
  label: string;
  description: string;
  revealTagIds: string[];
  x: number;
  y: number;
}

export interface ChapterDefinition {
  id: string;
  category: InvestigationCategory;
  location: string;
  scene: 'salon' | 'study' | 'garden';
  title: string;
  intro: string;
  question: string;
  candidateTags: TagDefinition[];
  options: DialogueOption[];
  observations: Observation[];
}

export interface ConflictDefinition {
  id: string;
  tagIds: [string, string];
  laceText: string;
  hiddenSide: string;
  reaction: string;
}

export interface NpcDefinition {
  id: string;
  name: string;
  honorific: '先生' | '小姐';
  monogram: string;
  role: string;
  motto: string;
  greeting: string;
  appearanceIntro: string;
  appearanceCandidates: TagDefinition[];
  chapters: ChapterDefinition[];
  conflicts: ConflictDefinition[];
  defaultHiddenSide: string;
  defaultReaction: string;
}

export interface Region {
  id: string;
  points: Point[];
}

export interface Placement {
  tagId: string;
  mode: TextMode;
  color?: string;
}

export interface CutSnapshot {
  regions: Region[];
  nextRegionId: number;
}

export interface GarmentDraft {
  regions: Region[];
  nextRegionId: number;
  history: CutSnapshot[];
  placements: Record<string, Placement>;
  placementOrder: string[];
  hideGarment?: boolean;
}

export interface DialogueEntry {
  id: string;
  speaker: 'player' | 'npc' | 'observer';
  text: string;
}

export interface VisitRun {
  id: string;
  npcId: string;
  seed: number;
  chapterIndex: number;
  appearanceCandidateIds: string[];
  revealedTagIds: string[];
  selectedTagIds: string[];
  chosenOptionIds: Record<string, string>;
  observedIds: string[];
  dialogue: DialogueEntry[];
  draft: GarmentDraft | null;
}

export interface ConflictResult {
  conflictId: string;
  tagIds: [string, string];
  laceText: string;
  hiddenSide: string;
  reaction: string;
}

export interface GarmentRecord {
  id: string;
  visitId: string;
  npcId: string;
  npcName: string;
  honorific: '先生' | '小姐';
  createdAt: string;
  tags: TagDefinition[];
  regions: Region[];
  placements: Record<string, Placement>;
  hideGarment?: boolean;
  conflict: ConflictResult | null;
  hiddenSide: string;
  reaction: string;
}

export interface GameState {
  phase: GamePhase;
  run: VisitRun | null;
  activeResult: GarmentRecord | null;
  archive: GarmentRecord[];
  notice: string | null;
}

export interface SaveData {
  schemaVersion: 1;
  savedAt: string;
  state: GameState;
}
