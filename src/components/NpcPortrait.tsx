import type { NpcDefinition } from '../types';

interface NpcPortraitProps {
  npc: NpcDefinition;
  className?: string;
}

/**
 * 构成主义肖像：全部由平面几何色块拼合，不再使用线条插画。
 * 每位访客拥有独立的面部结构与配色，色块按「背景 → 身体 → 颈部 → 头部 → 五官 → 头发」的顺序叠放。
 */
export function NpcPortrait({ npc, className = '' }: NpcPortraitProps) {
  const female = npc.honorific === '小姐';
  const ink = female ? '#16140f' : '#f4efe3';
  return (
    <svg className={`npc-portrait ${className}`} viewBox="0 0 320 380" role="img" aria-label={`${npc.name}${npc.honorific}的极简剪影肖像`}>
      <rect width="320" height="380" fill={female ? '#f2ede2' : '#101010'} />
      <path d="M18 18 H92" stroke={ink} strokeWidth="4" />
      <text x="18" y="38" className="portrait-index" fill={ink}>PORTRAIT / 0{female ? 2 : 1}</text>
      {female ? <WeisiFigure /> : <LannFigure />}
      <g className="portrait-tag">
        <rect x="14" y="318" width="88" height="46" fill={female ? '#f5efe2' : '#101010'} stroke={ink} strokeWidth="3" />
        <text x="24" y="355" className="portrait-monogram" fill={ink} fontSize="38">{npc.monogram}</text>
      </g>
    </svg>
  );
}

/**
 * 魏丝：米白底 + 纯黑剪影。宽檐帽遮面，只留肩颈轮廓与细白吊带。
 */
function WeisiFigure() {
  return (
    <g>
      {/* 肩颈与礼服主体（纯黑剪影） */}
      <path d="M70 380 L84 296 Q96 250 160 244 Q224 250 236 296 L250 380 Z" fill="#16140f" />
      {/* 颈部留白 */}
      <path d="M146 244 L160 268 L174 244 Z" fill="#f2ede2" />
      {/* 细白吊带 */}
      <path d="M118 268 L138 340" stroke="#f2ede2" strokeWidth="6" strokeLinecap="round" />
      <path d="M202 268 L182 340" stroke="#f2ede2" strokeWidth="6" strokeLinecap="round" />
      {/* 头部（被帽檐压住，仅露下半轮廓） */}
      <path d="M128 244 Q124 188 138 158 L182 158 Q196 188 192 244 Z" fill="#16140f" />
      {/* 帽冠 */}
      <path d="M128 108 Q128 62 160 60 Q192 62 192 108 L192 128 L128 128 Z" fill="#16140f" />
      {/* 宽帽檐（微微向右侧压低） */}
      <ellipse cx="160" cy="130" rx="128" ry="30" fill="#16140f" transform="rotate(-6 160 130)" />
    </g>
  );
}

/**
 * 蓝恩：黑底 + 白色线稿。上半顶帽，下半西装翻领与领带，中间大量负空间。
 */
function LannFigure() {
  return (
    <g stroke="#f4efe3" strokeLinejoin="round" strokeLinecap="round">
      {/* 帽冠（黑线、黑内） */}
      <rect x="116" y="26" width="88" height="64" rx="10" fill="#101010" strokeWidth="7" />
      {/* 帽檐 */}
      <ellipse cx="160" cy="92" rx="86" ry="13" fill="#f4efe3" strokeWidth="4" />
      {/* 西装外轮廓 */}
      <path d="M58 380 L92 284 L118 262" fill="none" strokeWidth="6" />
      <path d="M262 380 L228 284 L202 262" fill="none" strokeWidth="6" />
      {/* 翻领 */}
      <path d="M118 262 L160 302 L150 380" fill="none" strokeWidth="6" />
      <path d="M202 262 L160 302 L170 380" fill="none" strokeWidth="6" />
      {/* 衬衫 V 口 */}
      <path d="M138 262 L160 302 L182 262" fill="none" strokeWidth="5" />
      {/* 领带结与剑形领带 */}
      <circle cx="160" cy="300" r="9" fill="#f4efe3" stroke="none" />
      <path d="M154 312 L160 356 L166 312 Z" fill="#f4efe3" stroke="none" />
    </g>
  );
}
