import { SceneIllustration } from '../components/SceneIllustration';
import { CATEGORY_LABELS, selectedCount } from '../domain/rules';
import type { NpcDefinition, VisitRun } from '../types';

interface InvestigationScreenProps {
  npc: NpcDefinition;
  run: VisitRun;
  onDialogue: (chapterId: string, optionId: string) => void;
  onObserve: (chapterId: string, observationId: string) => void;
  onToggleTag: (tagId: string) => void;
  onComplete: () => void;
  onExit: () => void;
}

export function InvestigationScreen({ npc, run, onDialogue, onObserve, onToggleTag, onComplete, onExit }: InvestigationScreenProps) {
  const chapter = npc.chapters[run.chapterIndex];
  const selected = new Set(run.selectedTagIds);
  const revealed = new Set(run.revealedTagIds);
  const currentSelectedCount = selectedCount(run, npc, chapter.category);
  const chosenOptionId = run.chosenOptionIds[chapter.id];
  const latestDialogue = run.dialogue.filter((entry) => entry.id.includes(chapter.id) || entry.id.includes(chapter.options.find((option) => option.id === chosenOptionId)?.id ?? 'none')).slice(-2);
  const isLast = run.chapterIndex === npc.chapters.length - 1;

  return (
    <main className="investigation-screen game-screen">
      <header className="investigation-header">
        <div><small>HOUSE CALL / 0{run.chapterIndex + 2}</small><h1>{chapter.location}<span>·</span>{chapter.title}</h1></div>
        <div className="chapter-progress">
          {npc.chapters.map((item, index) => (
            <div className={index === run.chapterIndex ? 'active' : index < run.chapterIndex ? 'done' : ''} key={item.id}>
              <span>0{index + 1}</span><b>{CATEGORY_LABELS[item.category]}</b><small>{selectedCount(run, npc, item.category)}/5</small>
            </div>
          ))}
        </div>
        <button type="button" className="text-button investigation-exit" onClick={onExit}>换一位访客</button>
      </header>

      <div className="investigation-layout">
        <section className="scene-column">
          <SceneIllustration npc={npc} chapter={chapter} observedIds={run.observedIds} onObserve={(id) => onObserve(chapter.id, id)} />
          <div className="observation-caption"><span>自由观察</span><p>点击画面中的编号，记录没有被说出口的生活。</p></div>
          <details className="field-notes">
            <summary>走访笔记 <span>{run.dialogue.length}</span></summary>
            <div>{run.dialogue.map((entry) => <p key={entry.id}><b>{entry.speaker === 'npc' ? npc.name : entry.speaker === 'player' ? '你' : '观察'}</b>{entry.text}</p>)}</div>
          </details>
        </section>

        <aside className="dialogue-column">
          <div className="npc-line"><span>{npc.monogram}</span><p>{chapter.intro}</p></div>
          <h2>{chapter.question}</h2>
          <div className="dialogue-options">
            {chapter.options.map((option, index) => {
              const chosen = chosenOptionId === option.id;
              return (
                <button type="button" key={option.id} disabled={Boolean(chosenOptionId)} className={chosen ? 'is-chosen' : ''} onClick={() => onDialogue(chapter.id, option.id)}>
                  <span>{String.fromCharCode(65 + index)}</span><p>{option.text}</p><b>{chosen ? '已问' : '↗'}</b>
                </button>
              );
            })}
          </div>
          {chosenOptionId && (
            <div className="dialogue-response" aria-live="polite">
              <small>{npc.name}的回答</small>
              <p>{chapter.options.find((option) => option.id === chosenOptionId)?.response}</p>
            </div>
          )}
          {latestDialogue.length === 0 && !chosenOptionId && <p className="dialogue-hint">选择一个话题。另一条路会留到下一件衣服的想象里。</p>}

          <section className="candidate-section">
            <header><div><small>WORDS DISCOVERED</small><h3>提炼{CATEGORY_LABELS[chapter.category]}标签</h3></div><strong>{currentSelectedCount}<span>/5</span></strong></header>
            <p>对话与观察会揭示候选词。点击保留 5 个；再次点击可移除。</p>
            <div className="candidate-grid">
              {chapter.candidateTags.map((tag) => {
                const isRevealed = revealed.has(tag.id);
                const isSelected = selected.has(tag.id);
                if (!isRevealed) return <div className="candidate-locked" key={tag.id} aria-label="尚未发现的候选词">?</div>;
                return (
                  <button type="button" key={tag.id} className={`candidate-tag ${isSelected ? 'is-selected' : ''}`} onClick={() => onToggleTag(tag.id)} aria-pressed={isSelected}>
                    <span>{tag.text}</span><i>{isSelected ? '×' : '+'}</i>
                  </button>
                );
              })}
            </div>
          </section>
          <button type="button" className="primary-button chapter-complete" disabled={currentSelectedCount !== 5} onClick={onComplete}>
            <span>{isLast ? '带着 20 枚标签进入制衣间' : '收好标签，前往下一处'}</span><b>→</b>
          </button>
        </aside>
      </div>
    </main>
  );
}
