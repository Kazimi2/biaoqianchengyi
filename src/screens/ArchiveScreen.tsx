import { useState } from 'react';
import { GarmentSvg } from '../components/GarmentSvg';
import { formatDate } from '../utils';
import type { GarmentRecord } from '../types';

interface ArchiveScreenProps {
  records: GarmentRecord[];
  onClose: () => void;
}

export function ArchiveScreen({ records, onClose }: ArchiveScreenProps) {
  const [selectedId, setSelectedId] = useState(records[0]?.id ?? null);
  const selected = records.find((record) => record.id === selectedId) ?? records[0];

  return (
    <main className="archive-screen game-screen">
      <header className="archive-header"><div><small>PERMANENT COLLECTION</small><h1>成衣档案</h1><p>每一件作品都已定型。标签不能撤下，理解可以继续。</p></div><button type="button" className="secondary-button" onClick={onClose}>← 返回</button></header>
      {records.length === 0 || !selected ? (
        <div className="archive-empty"><b>00</b><h2>档案夹还是空的</h2><p>完成第一件衣服后，它会自动收藏在这里。</p></div>
      ) : (
        <div className="archive-layout">
          <aside className="archive-list" aria-label="已完成作品">
            {records.map((record, index) => (
              <button type="button" key={record.id} className={selected.id === record.id ? 'active' : ''} onClick={() => setSelectedId(record.id)}>
                <span>{String(records.length - index).padStart(2, '0')}</span><div><b>{record.npcName}{record.honorific}</b><small>{formatDate(record.createdAt)} · {record.conflict ? '矛盾花边' : '常规定型'}</small></div><i>↗</i>
              </button>
            ))}
          </aside>
          <section className="archive-piece">
            <div className="archive-garment"><GarmentSvg regions={selected.regions} placements={selected.placements} tags={selected.tags} conflict={selected.conflict} hideGarment={selected.hideGarment} idPrefix={`archive-${selected.id}`} /></div>
            <div className="archive-story"><small>LOOK / {selected.id.slice(-6).toUpperCase()}</small><h2>{selected.hiddenSide.replace(/的$/, '')}</h2><p>“{selected.reaction}”</p><dl><div><dt>试穿者</dt><dd>{selected.npcName}{selected.honorific}</dd></div><div><dt>定型时间</dt><dd>{formatDate(selected.createdAt)}</dd></div><div><dt>标签 / 区域</dt><dd>{selected.tags.length} / {selected.regions.length}</dd></div>{selected.conflict && <div><dt>矛盾花边</dt><dd>{selected.conflict.laceText}</dd></div>}</dl><span className="readonly-stamp">READ ONLY · 已定型</span></div>
          </section>
        </div>
      )}
    </main>
  );
}
