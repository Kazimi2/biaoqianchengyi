import { GarmentSvg } from '../components/GarmentSvg';
import { NpcPortrait } from '../components/NpcPortrait';
import type { GarmentRecord, NpcDefinition } from '../types';

interface ResultScreenProps {
  record: GarmentRecord;
  npc: NpcDefinition;
  onAgain: () => void;
  onTitle: () => void;
  onArchive: () => void;
}

export function ResultScreen({ record, npc, onAgain, onTitle, onArchive }: ResultScreenProps) {
  return (
    <main className="result-screen game-screen">
      <div className="result-marquee" aria-hidden="true"><span>THE HIDDEN SIDE · 隐藏的一面 · THE HIDDEN SIDE · 隐藏的一面 · </span></div>
      <section className="result-visual">
        <div className="result-portrait-wrap"><NpcPortrait npc={npc} /><span>试穿者 / {npc.monogram}</span></div>
        <div className="result-garment-wrap">
          <GarmentSvg regions={record.regions} placements={record.placements} tags={record.tags} conflict={record.conflict} hideGarment={record.hideGarment} idPrefix={`result-${record.id}`} />
          <div className="garment-seal">定型<br /><b>FINAL</b></div>
        </div>
      </section>
      <section className="result-story">
        <small>THE FITTING ROOM / 试穿记录</small>
        <p className="result-reaction">“{record.reaction}”</p>
        <div className="discovery-line"><span>你发现了</span><h1>{record.npcName}<small>{record.honorific}</small></h1><span>隐藏的一面</span></div>
        <h2>{record.hiddenSide.replace(/的$/, '')}</h2>
        {record.conflict ? (
          <div className="result-conflict"><b>矛盾花边</b><p>{record.conflict.laceText}</p><span>相互冲突的词没有消失，它们一起留在了裙摆。</span></div>
        ) : (
          <div className="result-conflict no-conflict"><b>设计札记</b><p>没有矛盾，也并不意味着简单。</p><span>你选择的 20 个词，共同构成了今天的他/她。</span></div>
        )}
        <div className="result-actions">
          <button type="button" className="primary-button" onClick={onTitle}><span>换一位访客</span><b>→</b></button>
          <button type="button" className="secondary-button" onClick={onAgain}><span>重新走访，再做一件</span><b>↻</b></button>
          <button type="button" className="text-button" onClick={onArchive}>查看作品档案 →</button>
        </div>
      </section>
    </main>
  );
}
