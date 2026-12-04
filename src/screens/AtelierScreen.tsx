import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GarmentSvg } from '../components/GarmentSvg';
import { TagTray } from '../components/TagTray';
import { CATEGORY_COLORS, TEXT_COLORS } from '../domain/colors';
import { polygonArea } from '../features/cutting/geometry';
import { useCutting } from '../features/cutting/useCutting';
import { useTagDrag } from '../features/labels/useTagDrag';
import { canFinalize, detectConflict, selectedTags } from '../domain/rules';
import type { GameAction } from '../state/gameReducer';
import type { NpcDefinition, TextMode, VisitRun } from '../types';
import { createId } from '../utils';

interface AtelierScreenProps {
  npc: NpcDefinition;
  run: VisitRun;
  phase: 'cutting' | 'placement';
  dispatch: React.Dispatch<GameAction>;
  onExit: () => void;
}

const TEXT_MODES: { id: TextMode; label: string; symbol: string }[] = [
  { id: 'stretch', label: '随形', symbol: '⤢' },
  { id: 'vertical', label: '竖排', symbol: '↕' },
  { id: 'curve', label: '弧形', symbol: '∿' },
];

export function AtelierScreen({ npc, run, phase, dispatch, onExit }: AtelierScreenProps) {
  const draft = run.draft!;
  const svgRef = useRef<SVGSVGElement>(null);
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(draft.regions[0]?.id ?? null);
  const [selectedTagId, setSelectedTagId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [trayOpen, setTrayOpen] = useState(true);
  const tags = useMemo(() => selectedTags(npc, run), [npc, run]);
  const conflict = useMemo(() => phase === 'placement' ? detectConflict(npc, draft) : null, [npc, draft, phase]);
  const selectedPlacement = selectedRegionId ? draft.placements[selectedRegionId] : undefined;
  const selectedRegionTag = selectedPlacement ? tags.find((tag) => tag.id === selectedPlacement.tagId) : undefined;
  const placedCount = Object.keys(draft.placements).length;

  useEffect(() => {
    if (!selectedRegionId || !draft.regions.some((region) => region.id === selectedRegionId)) {
      const largest = [...draft.regions].sort((a, b) => Math.abs(polygonArea(b.points)) - Math.abs(polygonArea(a.points)))[0];
      setSelectedRegionId(largest?.id ?? null);
    }
  }, [draft.regions, selectedRegionId]);

  const onCut = useCallback((regionId: string, path: { x: number; y: number }[]) => {
    dispatch({ type: 'CUT_REGION', regionId, path });
  }, [dispatch]);
  const onSelectRegion = useCallback((regionId: string) => setSelectedRegionId(regionId), []);
  const cutting = useCutting({ svgRef, onCut, onSelect: onSelectRegion });

  const onDrop = useCallback((tagId: string, regionId: string) => {
    dispatch({ type: 'PLACE_TAG', tagId, regionId });
    setSelectedRegionId(regionId);
    setSelectedTagId(null);
    if (window.matchMedia('(max-width: 820px)').matches) setTrayOpen(true);
  }, [dispatch]);
  const onSelectTag = useCallback((tagId: string) => {
    const next = selectedTagId === tagId ? null : tagId;
    setSelectedTagId(next);
    if (next && window.matchMedia('(max-width: 820px)').matches) setTrayOpen(false);
  }, [selectedTagId]);
  const { drag, begin } = useTagDrag({ onDrop, onSelect: onSelectTag });

  const handleRegionClick = (regionId: string) => {
    setSelectedRegionId(regionId);
    if (phase === 'placement' && selectedTagId) {
      dispatch({ type: 'PLACE_TAG', tagId: selectedTagId, regionId });
      setSelectedTagId(null);
      if (window.matchMedia('(max-width: 820px)').matches) setTrayOpen(true);
    }
  };

  const finalize = () => {
    dispatch({ type: 'FINALIZE', recordId: createId('garment'), createdAt: new Date().toISOString() });
    setConfirming(false);
  };

  return (
    <main className={`atelier-screen game-screen phase-${phase}`}>
      <header className="atelier-header">
        <button type="button" className="atelier-exit" onClick={() => setExiting(true)}>← 访客名册</button>
        <div className="atelier-title"><small>LABEL ATELIER / {npc.name}</small><h1>{phase === 'cutting' ? '自由剪裁' : '文字排版'}</h1></div>
        <div className="atelier-steps" aria-label="制衣步骤">
          <span className="done">01 走访</span><i>→</i><span className={phase === 'cutting' ? 'active' : 'done'}>02 剪裁</span><i>→</i><span className={phase === 'placement' ? 'active' : ''}>03 排版</span><i>→</i><span>04 定型</span>
        </div>
        <div className="region-counter"><strong>{phase === 'cutting' ? draft.regions.length : placedCount}</strong><span>/20<br />{phase === 'cutting' ? '区域' : '标签'}</span></div>
      </header>

      <div className="atelier-layout">
        <section className="garment-workbench">
          <div className="workbench-ruler ruler-top" aria-hidden="true">00 — 05 — 10 — 15 — 20</div>
          <div className="workbench-ruler ruler-side" aria-hidden="true">FORM / TEXT / BODY</div>
          <GarmentSvg
            svgRef={svgRef}
            regions={draft.regions}
            placements={draft.placements}
            hideGarment={phase === 'placement' && draft.hideGarment}
            tags={tags}
            conflict={conflict}
            idPrefix={`draft-${run.id}`}
            interactive
            selectedRegionId={selectedRegionId}
            cuttingRegionId={cutting.activeRegion}
            cuttingPath={cutting.path}
            onRegionClick={handleRegionClick}
            onRegionPointerDown={phase === 'cutting' ? cutting.start : undefined}
            onRegionPointerMove={phase === 'cutting' ? cutting.move : undefined}
            onRegionPointerUp={phase === 'cutting' ? cutting.finish : undefined}
            onRegionPointerCancel={phase === 'cutting' ? cutting.cancel : undefined}
          />
          <div className="workbench-caption"><span>{phase === 'cutting' ? 'CUT THE SURFACE' : 'WORDS BECOME FORM'}</span><b>{npc.monogram} / {run.id.slice(-4).toUpperCase()}</b></div>
        </section>

        {phase === 'cutting' ? (
          <aside className="cutting-panel">
            <div className="panel-index">02 / CUTTING</div>
            <h2>一条线，<br />让衣面分成两面。</h2>
            <ol className="cutting-instructions">
              <li><b>1</b><p>点击选择要切割的区域，当前区域以红框标出。</p></li>
              <li><b>2</b><p>从该区域的一处边缘起笔，自由画到另一处边缘。</p></li>
              <li><b>3</b><p>每条有效线增加一个区域。无效线不会消耗次数。</p></li>
            </ol>
            <div className="cut-progress" aria-label={`已完成 ${draft.regions.length} 个区域，共 20 个`}>
              {Array.from({ length: 20 }, (_, index) => <i key={index} className={index < draft.regions.length ? 'filled' : ''} />)}
            </div>
            <p className="cut-remaining">还需 <strong>{20 - draft.regions.length}</strong> 次有效切割</p>
            <div className="cutting-actions">
              <button type="button" className="secondary-button" onClick={() => dispatch({ type: 'UNDO_CUT' })} disabled={draft.history.length === 0}>撤销上一刀</button>
              <button type="button" className="primary-button" onClick={() => dispatch({ type: 'ENTER_PLACEMENT' })} disabled={draft.regions.length !== 20}><span>锁定版型，开始排版</span><b>→</b></button>
            </div>
            <p className="irreversible-note">进入排版后，区域分割线将锁定；定型前仍可调整标签。</p>
          </aside>
        ) : (
          <aside className={`placement-panel ${trayOpen ? 'tray-open' : 'tray-closed'}`}>
            <button type="button" className="tray-toggle" onClick={() => setTrayOpen((open) => !open)} aria-expanded={trayOpen}>
              <span>标签盘 · {placedCount}/20</span><b>{trayOpen ? '−' : '+'}</b>
            </button>
            <div className="placement-instructions"><b>{selectedTagId ? `已拿起「${tags.find((tag) => tag.id === selectedTagId)?.text}」` : '把词，放进衣服。'}</b><p>{selectedTagId ? '现在点击一个区域，即可放置或交换。' : '拖拽标签到区域，或点标签后再点区域。已用标签可再次拖动。'}</p></div>
            <button type="button" className={`garment-visibility-toggle ${draft.hideGarment ? 'active' : ''}`} aria-pressed={draft.hideGarment ?? false} onClick={() => dispatch({ type: 'TOGGLE_HIDE_GARMENT' })}>
              <span>◐ 隐去衣形，只留文字</span><b>{draft.hideGarment ? '已开启' : '关闭'}</b>
            </button>
            {trayOpen && <TagTray tags={tags} draft={draft} selectedTagId={selectedTagId} onDragStart={begin} />}
            <section className="region-inspector">
              <header><span>区域 {String(draft.regions.findIndex((region) => region.id === selectedRegionId) + 1).padStart(2, '0')}</span><b>{selectedRegionTag?.text ?? '尚未放入标签'}</b></header>
              <div className="text-mode-buttons">
                {TEXT_MODES.map((mode) => (
                  <button type="button" key={mode.id} disabled={!selectedPlacement} className={selectedPlacement?.mode === mode.id ? 'active' : ''} onClick={() => selectedRegionId && dispatch({ type: 'SET_TEXT_MODE', regionId: selectedRegionId, mode: mode.id })}>
                    <span>{mode.symbol}</span>{mode.label}
                  </button>
                ))}
              </div>
              <div className="color-picker">
                <span className="color-picker-label">字色</span>
                <div className="color-swatches" role="group" aria-label="选择标签文字颜色">
                  <button
                    type="button"
                    className={`color-swatch auto ${selectedPlacement && !selectedPlacement.color ? 'active' : ''}`}
                    disabled={!selectedPlacement}
                    onClick={() => selectedRegionId && dispatch({ type: 'SET_PLACEMENT_COLOR', regionId: selectedRegionId, color: null })}
                    style={{ '--swatch': CATEGORY_COLORS[selectedRegionTag?.category ?? 'appearance'] } as React.CSSProperties}
                    title="跟随标签类别"
                    aria-label="跟随标签类别"
                  ><i /></button>
                  {TEXT_COLORS.map((color) => (
                    <button
                      type="button"
                      key={color.id}
                      className={`color-swatch ${selectedPlacement?.color === color.value ? 'active' : ''}`}
                      disabled={!selectedPlacement}
                      onClick={() => selectedRegionId && dispatch({ type: 'SET_PLACEMENT_COLOR', regionId: selectedRegionId, color: color.value })}
                      style={{ '--swatch': color.value } as React.CSSProperties}
                      title={color.label}
                      aria-label={color.label}
                      aria-pressed={selectedPlacement?.color === color.value}
                    ><i /></button>
                  ))}
                </div>
              </div>
              <button type="button" className="remove-tag-button" disabled={!selectedPlacement} onClick={() => selectedRegionId && dispatch({ type: 'REMOVE_TAG', regionId: selectedRegionId })}>从区域撤下标签</button>
            </section>
            {conflict && <div className="conflict-preview"><small>CONTRADICTION DETECTED</small><b>矛盾正在裙摆生长</b><p>「{conflict.laceText}」将成为唯一的黑色文字花边。</p></div>}
            <button type="button" className="primary-button finalize-button" disabled={!canFinalize(draft)} onClick={() => setConfirming(true)}><span>完成定型，邀请试穿</span><b>→</b></button>
          </aside>
        )}
      </div>

      {drag?.moved && <div className="drag-ghost" style={{ left: drag.x, top: drag.y }}>{drag.text}</div>}
      {confirming && (
        <div className="modal-backdrop" role="presentation" onClick={() => setConfirming(false)}>
          <section className="finalize-modal" role="dialog" aria-modal="true" aria-labelledby="finalize-title" onClick={(event) => event.stopPropagation()}>
            <span className="modal-stamp">FINAL / 最终工序</span>
            <h2 id="finalize-title">让这件衣服<br />成为定局？</h2>
            <p>定型后，20 枚标签与衣面分割都无法撤下或重排。没有错误的作品，只有被揭示的人。</p>
            {conflict && <blockquote>黑色矛盾花边：{conflict.laceText}</blockquote>}
            <div><button type="button" className="secondary-button" onClick={() => setConfirming(false)}>再检查一遍</button><button type="button" className="primary-button" onClick={finalize}><span>确认定型</span><b>↗</b></button></div>
          </section>
        </div>
      )}
      {exiting && (
        <div className="modal-backdrop" role="presentation" onClick={() => setExiting(false)}>
          <section className="finalize-modal" role="dialog" aria-modal="true" aria-labelledby="exit-title" onClick={(event) => event.stopPropagation()}>
            <span className="modal-stamp">EXIT / 离开工坊</span>
            <h2 id="exit-title">要离开这位访客<br />换一位吗？</h2>
            <p>本次的剪裁与排版不会保存。已完成的作品仍留在作品档案里。</p>
            <div><button type="button" className="secondary-button" onClick={() => setExiting(false)}>继续制衣</button><button type="button" className="primary-button" onClick={onExit}><span>返回访客名册</span><b>↗</b></button></div>
          </section>
        </div>
      )}
    </main>
  );
}
