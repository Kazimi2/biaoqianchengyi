import type { ChapterDefinition, NpcDefinition } from '../types';
import { NpcPortrait } from './NpcPortrait';

interface SceneIllustrationProps {
  npc: NpcDefinition;
  chapter: ChapterDefinition;
  observedIds: string[];
  onObserve: (observationId: string) => void;
}

export function SceneIllustration({ npc, chapter, observedIds, onObserve }: SceneIllustrationProps) {
  return (
    <div className={`scene-illustration scene-${chapter.scene}`}>
      <svg viewBox="0 0 640 400" role="img" aria-label={`${chapter.location}，点击标记观察生活细节`}>
        <rect width="640" height="400" fill="#e9e0ce" />
        <path d="M0 338 L640 270 V400 H0 Z" fill="#c8b99e" />
        <path d="M0 0 H640 V30 H0 Z" fill="#191916" />
        <path d="M20 45 H205 V265 H20 Z" fill="#f7f1e5" stroke="#191916" strokeWidth="6" />
        <path d="M112 45 V265 M20 152 H205" stroke="#191916" strokeWidth="5" />
        <circle cx="112" cy="110" r="40" fill="#d9362b" />
        {chapter.scene === 'salon' && (
          <g>
            <path d="M174 285 L464 254 L532 346 L129 366 Z" fill="#176b52" stroke="#191916" strokeWidth="6" />
            <path d="M181 218 L432 202 L466 287 L168 308 Z" fill="#d9362b" stroke="#191916" strokeWidth="6" />
            <path d="M159 360 L151 393 M505 344 L521 385" stroke="#191916" strokeWidth="12" />
            <circle cx="530" cy="116" r="52" fill="#76502f" />
            <path d="M530 168 V283 M482 284 H579" stroke="#191916" strokeWidth="8" />
          </g>
        )}
        {chapter.scene === 'study' && (
          <g>
            <path d="M282 44 H600 V248 H282 Z" fill="#76502f" stroke="#191916" strokeWidth="6" />
            <path d="M282 110 H600 M282 180 H600" stroke="#191916" strokeWidth="6" />
            {[300, 338, 382, 438, 486, 546].map((x, index) => (
              <path key={x} d={`M${x} 61 V101`} stroke={index % 2 ? '#d9362b' : '#176b52'} strokeWidth="22" />
            ))}
            <path d="M151 286 L499 247 L555 313 L109 357 Z" fill="#191916" />
            <path d="M148 344 V396 M510 318 L526 380" stroke="#191916" strokeWidth="13" />
            <path d="M308 230 L410 219 L433 253 L302 267 Z" fill="#f7f1e5" stroke="#d9362b" strokeWidth="5" />
          </g>
        )}
        {chapter.scene === 'garden' && (
          <g>
            <rect width="640" height="400" fill="#dce0c9" />
            <circle cx="508" cy="80" r="47" fill="#d9362b" />
            <path d="M0 328 L640 222 V400 H0 Z" fill="#176b52" />
            <path d="M260 400 L359 203 L468 400 Z" fill="#e9e0ce" />
            <path d="M315 260 L60 76 M345 227 L584 39" stroke="#191916" strokeWidth="8" />
            {[70, 175, 505].map((x, index) => (
              <g key={x}>
                <path d={`M${x} 300 V128`} stroke="#76502f" strokeWidth="14" />
                <path d={index % 2 ? `M${x - 62} 170 L${x} 52 L${x + 65} 170 Z` : `M${x - 58} 112 L${x + 58} 112 L${x} 212 Z`} fill="#176b52" stroke="#191916" strokeWidth="5" />
              </g>
            ))}
          </g>
        )}
        <text x="24" y="385" className="scene-caption" fill="#191916">{chapter.location} / OBSERVE</text>
      </svg>
      <NpcPortrait npc={npc} className="scene-npc" />
      {chapter.observations.map((observation, index) => {
        const observed = observedIds.includes(observation.id);
        const x = observation.x >= 0 && observation.x <= 100 ? observation.x : (observation.x / 640) * 100;
        const y = observation.y >= 0 && observation.y <= 100 ? observation.y : (observation.y / 400) * 100;
        return (
          <button
            type="button"
            key={observation.id}
            className={`observation-marker ${observed ? 'is-observed' : ''}`}
            style={{ left: `${Math.max(8, Math.min(88, x))}%`, top: `${Math.max(12, Math.min(82, y))}%` }}
            onClick={() => onObserve(observation.id)}
            aria-label={`${observed ? '已观察' : '观察'}：${observation.label}`}
          >
            <span>{observed ? '✓' : `0${index + 1}`}</span>
            <b>{observation.label}</b>
          </button>
        );
      })}
    </div>
  );
}
