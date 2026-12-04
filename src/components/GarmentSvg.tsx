import { useMemo } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { HEM_PATH } from '../data/garment';
import { placementColor } from '../domain/colors';
import { layoutText } from '../features/labels/textLayout';
import type { ConflictResult, Placement, Point, Region, TagDefinition } from '../types';

interface GarmentSvgProps {
  regions: Region[];
  placements: Record<string, Placement>;
  tags: TagDefinition[];
  conflict?: ConflictResult | null;
  idPrefix: string;
  svgRef?: RefObject<SVGSVGElement | null>;
  interactive?: boolean;
  selectedRegionId?: string | null;
  cuttingRegionId?: string | null;
  cuttingPath?: Point[];
  onRegionClick?: (regionId: string) => void;
  onRegionPointerDown?: (event: ReactPointerEvent, regionId: string) => void;
  onRegionPointerMove?: (event: ReactPointerEvent) => void;
  onRegionPointerUp?: (event: ReactPointerEvent) => void;
  onRegionPointerCancel?: () => void;
  hideGarment?: boolean;
  className?: string;
}

export function pointsAttribute(points: Point[]): string {
  return points.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ');
}

export function GarmentSvg({
  regions,
  placements,
  tags,
  conflict,
  idPrefix,
  svgRef,
  interactive = false,
  selectedRegionId,
  cuttingRegionId,
  cuttingPath = [],
  onRegionClick,
  onRegionPointerDown,
  onRegionPointerMove,
  onRegionPointerUp,
  onRegionPointerCancel,
  hideGarment = false,
  className = '',
}: GarmentSvgProps) {
  const tagMap = useMemo(() => new Map(tags.map((tag) => [tag.id, tag])), [tags]);
  const hemId = `${idPrefix}-hem`;

  return (
    <svg
      ref={svgRef}
      className={`garment-svg ${className}`}
      viewBox="0 0 400 560"
      role="img"
      aria-label="由中文标签排版构成的成衣"
    >
      <defs>
        <path id={hemId} d={HEM_PATH} />
        {regions.map((region) => (
          <clipPath id={`${idPrefix}-clip-${region.id}`} key={`clip-${region.id}`}>
            <polygon points={pointsAttribute(region.points)} />
          </clipPath>
        ))}
      </defs>

      <rect x="0" y="0" width="400" height="560" fill="#f4eedf" />
      {!hideGarment && (
        <g className="garment-construction-lines" aria-hidden="true">
          <path d="M 18 516 L 382 42" />
          <circle cx="200" cy="278" r="228" />
        </g>
      )}

      {regions.map((region, index) => {
        const placement = placements[region.id];
        const tag = placement ? tagMap.get(placement.tagId) : undefined;
        const lines = placement && tag ? layoutText(region, tag.text, placement.mode) : [];
        return (
          <g key={region.id} className="garment-region">
            <polygon
              points={pointsAttribute(region.points)}
              fill={hideGarment ? 'transparent' : index % 3 === 0 ? '#eee4d1' : '#f8f3e8'}
              stroke={selectedRegionId === region.id ? '#e52b23' : hideGarment ? 'transparent' : '#191916'}
              strokeWidth={selectedRegionId === region.id ? 3 : 1.5}
              strokeDasharray={hideGarment && selectedRegionId === region.id ? '7 6' : undefined}
            />
            {tag && (
              <g clipPath={`url(#${idPrefix}-clip-${region.id})`} fill={placementColor(tag.category, placement?.color)}>
                {lines.map((line) => (
                  <g key={line.id} className="garment-word">
                    {line.glyphs.map((glyph, glyphIndex) => (
                      <text
                        key={`${line.id}-${glyphIndex}`}
                        x="0"
                        y="0"
                        fontSize={glyph.size}
                        fontWeight="900"
                        textAnchor="middle"
                        dominantBaseline="central"
                        transform={`translate(${glyph.x.toFixed(2)} ${glyph.y.toFixed(2)}) rotate(${glyph.rotate.toFixed(2)}) scale(${(glyph.scaleX ?? 1).toFixed(3)} ${(glyph.scaleY ?? 1).toFixed(3)})${glyph.skewX ? ` skewX(${glyph.skewX})` : ''}`}
                      >
                        {glyph.char}
                      </text>
                    ))}
                  </g>
                ))}
              </g>
            )}
            {!tag && interactive && (
              <text className="empty-region-number" x={region.points.reduce((sum, point) => sum + point.x, 0) / region.points.length} y={region.points.reduce((sum, point) => sum + point.y, 0) / region.points.length}>
                {String(index + 1).padStart(2, '0')}
              </text>
            )}
          </g>
        );
      })}

      {conflict && (
        <g className="conflict-lace" aria-label={`矛盾花边：${conflict.laceText}`}>
          <path d={HEM_PATH} className="lace-baseline" visibility={hideGarment ? 'hidden' : undefined} />
          <text fontSize="17" fontWeight="900" fill="#11110f" textLength="360" lengthAdjust="spacingAndGlyphs">
            <textPath href={`#${hemId}`} startOffset="0%">
              {`${conflict.laceText} × ${conflict.laceText} × ${conflict.laceText}`}
            </textPath>
          </text>
        </g>
      )}

      {interactive && [...regions].sort((a, b) => Number(a.id === selectedRegionId) - Number(b.id === selectedRegionId)).map((region) => (
        <polygon
          key={`hit-${region.id}`}
          data-region-id={region.id}
          points={pointsAttribute(region.points)}
          className="region-hit-area"
          fill="transparent"
          stroke={cuttingRegionId === region.id ? '#e52b23' : 'transparent'}
          strokeWidth="3"
          onClick={() => onRegionClick?.(region.id)}
          onPointerDown={(event) => onRegionPointerDown?.(event, region.id)}
          onPointerMove={onRegionPointerMove}
          onPointerUp={onRegionPointerUp}
          onPointerCancel={onRegionPointerCancel}
        />
      ))}

      {cuttingPath.length > 1 && (
        <polyline
          className="cutting-stroke"
          points={pointsAttribute(cuttingPath)}
          fill="none"
          stroke="#e52b23"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          pointerEvents="none"
        />
      )}
    </svg>
  );
}
