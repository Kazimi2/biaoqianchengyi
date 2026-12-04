import { NpcPortrait } from '../components/NpcPortrait';
import type { NpcDefinition, VisitRun } from '../types';

interface FirstImpressionScreenProps {
  npc: NpcDefinition;
  run: VisitRun;
  onToggle: (tagId: string) => void;
  onConfirm: () => void;
  onExit: () => void;
}

export function FirstImpressionScreen({ npc, run, onToggle, onConfirm, onExit }: FirstImpressionScreenProps) {
  const candidates = run.appearanceCandidateIds
    .map((id) => npc.appearanceCandidates.find((tag) => tag.id === id))
    .filter((tag): tag is (typeof npc.appearanceCandidates)[number] => Boolean(tag));
  const selected = new Set(run.selectedTagIds);

  return (
    <main className="first-impression-screen game-screen">
      <section className="portrait-panel">
        <div className="vertical-caption">FIRST IMPRESSION / 第一印象</div>
        <NpcPortrait npc={npc} />
        <div className="portrait-nameplate">
          <span>{npc.role}</span>
          <h1>{npc.name}<small>{npc.honorific}</small></h1>
          <p>“{npc.greeting}”</p>
        </div>
      </section>
      <section className="impression-worksheet">
        <header>
          <div className="step-number">01</div>
          <div><small>OBSERVE BEFORE YOU ASK</small><h2>先记住你看见的样子</h2></div>
        </header>
        <p className="worksheet-intro">{npc.appearanceIntro}</p>
        <div className="selection-meter" aria-live="polite">
          <strong>{String(selected.size).padStart(2, '0')}</strong><span>/ 05</span>
          <div>{Array.from({ length: 5 }, (_, index) => <i className={index < selected.size ? 'filled' : ''} key={index} />)}</div>
        </div>
        <div className="impression-word-pool">
          {candidates.map((tag, index) => (
            <button
              type="button"
              key={tag.id}
              className={`impression-word ${selected.has(tag.id) ? 'is-selected' : ''}`}
              onClick={() => onToggle(tag.id)}
              aria-pressed={selected.has(tag.id)}
              style={{ '--word-index': index } as React.CSSProperties}
            >
              <span>{tag.text}{tag.note && <small>{tag.note}</small>}</span><i>{selected.has(tag.id) ? '×' : '+'}</i>
            </button>
          ))}
        </div>
        <div className="worksheet-action">
          <p>描述没有对错。选定你作为设计师最在意的 <strong>5 个细节</strong>。</p>
          <div className="worksheet-buttons">
            <button type="button" className="text-button" onClick={onExit}>换一位访客</button>
            <button type="button" className="primary-button" disabled={selected.size !== 5} onClick={onConfirm}>
              <span>记下第一印象</span><b>→</b>
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
