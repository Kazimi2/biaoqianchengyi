import type { NpcDefinition } from '../types';
import portraitLann from '../assets/portrait-lann.jpg';
import portraitWeisi from '../assets/portrait-weisi.jpg';

interface NpcPortraitProps {
  npc: NpcDefinition;
  className?: string;
}

/**
 * 直接使用用户提供的原始头像图片（礼帽西装线稿 / 宽檐帽女士剪影），不再手绘 SVG。
 * 仅在原图上方叠放 PORTRAIT 编号与 Monogram 标签，保持版式一致。
 */
export function NpcPortrait({ npc, className = '' }: NpcPortraitProps) {
  const female = npc.honorific === '小姐';
  const portrait = female ? portraitWeisi : portraitLann;
  const ink = female ? '#16140f' : '#f4efe3';
  return (
    <div className={`npc-portrait ${className}`} style={{ position: 'relative', width: '100%', aspectRatio: '320 / 380', overflow: 'hidden', background: female ? '#f2ede2' : '#101010' }}>
      <img
        src={portrait}
        alt={`${npc.name}${npc.honorific}的肖像`}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
        draggable={false}
      />
      <div style={{ position: 'absolute', top: 18, left: 18, right: 18, borderTop: `2px solid ${ink}`, pointerEvents: 'none' }}>
        <div className="portrait-index" style={{ color: ink, fontSize: 10, letterSpacing: 2, marginTop: 6 }}>
          PORTRAIT / 0{female ? 2 : 1}
        </div>
      </div>
      <div className="portrait-tag" style={{ position: 'absolute', left: 14, bottom: 14, width: 88, height: 46, background: female ? '#f5efe2' : '#101010', border: `3px solid ${ink}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span className="portrait-monogram" style={{ color: ink, fontSize: 30, fontWeight: 900 }}>{npc.monogram}</span>
      </div>
    </div>
  );
}
