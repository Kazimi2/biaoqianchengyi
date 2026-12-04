import type { GamePhase, GameState, SaveData } from '../types';

const SCHEMA_VERSION = 1;
const STORAGE_KEY = `label-atelier:${import.meta.env.BASE_URL}`;

export const initialState: GameState = {
  phase: 'title',
  run: null,
  activeResult: null,
  archive: [],
  notice: null,
};

const phases: GamePhase[] = [
  'title',
  'first-impression',
  'investigation',
  'cutting',
  'placement',
  'result',
  'archive',
];

function isGameState(value: unknown): value is GameState {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<GameState>;
  return (
    phases.includes(candidate.phase as GamePhase) &&
    Array.isArray(candidate.archive) &&
    (candidate.run === null || typeof candidate.run === 'object') &&
    (candidate.activeResult === null || typeof candidate.activeResult === 'object')
  );
}

export interface LoadResult {
  state: GameState;
  recovered: boolean;
}

export function loadGame(): LoadResult {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { state: initialState, recovered: false };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (parsed.schemaVersion !== SCHEMA_VERSION || !isGameState(parsed.state)) {
      return {
        state: { ...initialState, notice: '旧存档版本不兼容；原始数据仍保留，开始新走访后才会覆盖。' },
        recovered: true,
      };
    }
    return { state: parsed.state, recovered: false };
  } catch {
    return {
      state: { ...initialState, notice: '存档暂时无法读取；原始数据仍保留，开始新走访后才会覆盖。' },
      recovered: true,
    };
  }
}

export function saveGame(state: GameState): boolean {
  try {
    const data: SaveData = {
      schemaVersion: SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      state,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function clearGame(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export { STORAGE_KEY };
