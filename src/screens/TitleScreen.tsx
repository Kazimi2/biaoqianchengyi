import { NPCS } from '../data/npcs';
import { NpcPortrait } from '../components/NpcPortrait';
import type { GarmentRecord } from '../types';

interface TitleScreenProps {
  archive: GarmentRecord[];
  onStart: (npcId: string) => void;
  onArchive: () => void;
}

export function TitleScreen({ archive, onStart, onArchive }: TitleScreenProps) {
  return (
    <main className="title-screen">
      <section className="title-hero">
        <div className="title-kicker"><span>FIELD NOTES</span><span>NO. 20 / 20</span></div>
        <div className="title-wordmark" aria-label="标签成衣">
          <span className="title-label">标签</span>
          <span className="title-garment">成衣</span>
        </div>
        <div className="title-english">LABEL<br />ATELIER</div>
        <div className="title-orbit" aria-hidden="true"><i /><b>字</b></div>
        <p className="title-manifesto">衣服不说真话。<br /><strong>但你选择的词，会。</strong></p>
        <div className="title-rules">
          <span>走访日常</span><i>→</i><span>提炼标签</span><i>→</i><span>文字成衣</span>
        </div>
      </section>

      <section className="visitor-book" aria-labelledby="visitor-title">
        <header className="section-heading">
          <div><small>VISITOR'S BOOK</small><h2 id="visitor-title">今日访客名册</h2></div>
          <button type="button" className="text-button" onClick={onArchive} disabled={archive.length === 0}>
            作品档案 <sup>{String(archive.length).padStart(2, '0')}</sup>
          </button>
        </header>
        <p className="section-intro">选择一封请柬。先去理解一个人，再为他/她做一件衣服。</p>
        <div className="npc-cards">
          {NPCS.map((npc, index) => (
            <article className={`npc-card npc-card-${index + 1}`} key={npc.id}>
              <div className="npc-card-portrait"><NpcPortrait npc={npc} /></div>
              <div className="npc-card-copy">
                <span className="invitation-number">请柬 / 0{index + 1}</span>
                <h3>{npc.name}<small>{npc.honorific}</small></h3>
                <p className="npc-role">{npc.role}</p>
                <blockquote>“{npc.motto}”</blockquote>
                <button type="button" className="primary-button" onClick={() => onStart(npc.id)}>
                  <span>接受请柬</span><b>↗</b>
                </button>
              </div>
            </article>
          ))}
        </div>
        <footer className="title-footer"><span>没有错误搭配，只有尚未被发现的人。</span><span>进度仅保存在当前浏览器</span></footer>
      </section>
    </main>
  );
}
