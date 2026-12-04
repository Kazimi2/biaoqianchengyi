import { afterEach, describe, expect, it } from 'vitest';
import type { GameState } from '../types';
import { initialState, loadGame, saveGame, STORAGE_KEY } from './persistence';

afterEach(() => {
  localStorage.clear();
});

describe('存档恢复', () => {
  it('合法存档可以完整恢复', () => {
    const state: GameState = {
      phase: 'first-impression',
      run: {
        id: 'saved-visit',
        npcId: 'lann',
        seed: 7,
        chapterIndex: 0,
        appearanceCandidateIds: ['lann-appearance-01'],
        revealedTagIds: [],
        selectedTagIds: ['lann-appearance-01'],
        chosenOptionIds: {},
        observedIds: [],
        dialogue: [],
        draft: null,
      },
      activeResult: null,
      archive: [],
      notice: '保存时的提示',
    };

    expect(saveGame(state)).toBe(true);
    expect(loadGame()).toEqual({ state, recovered: false });
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.schemaVersion).toBe(1);
    expect(saved.state).toEqual(state);
    expect(typeof saved.savedAt).toBe('string');
  });

  it('损坏的 JSON 会恢复到初始状态、给出提示并保留原始数据', () => {
    const corruptSave = '{not valid json';
    localStorage.setItem(STORAGE_KEY, corruptSave);

    const result = loadGame();
    expect(result.recovered).toBe(true);
    expect(result.state).toEqual({
      ...initialState,
      notice: '存档暂时无法读取；原始数据仍保留，开始新走访后才会覆盖。',
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBe(corruptSave);
  });

  it('不兼容的存档版本会给出恢复提示且不清除原始数据', () => {
    const oldSave = JSON.stringify({ schemaVersion: 0, state: initialState });
    localStorage.setItem(STORAGE_KEY, oldSave);

    const result = loadGame();
    expect(result.recovered).toBe(true);
    expect(result.state).toEqual({
      ...initialState,
      notice: '旧存档版本不兼容；原始数据仍保留，开始新走访后才会覆盖。',
    });
    expect(localStorage.getItem(STORAGE_KEY)).toBe(oldSave);
  });
});
