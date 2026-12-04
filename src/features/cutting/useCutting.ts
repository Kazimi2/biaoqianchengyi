import { useCallback, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import type { Point } from '../../types';

interface CuttingOptions {
  svgRef: RefObject<SVGSVGElement | null>;
  onCut: (regionId: string, path: Point[]) => void;
  onSelect: (regionId: string) => void;
}

function toSvgPoint(svg: SVGSVGElement, clientX: number, clientY: number): Point | null {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
  return { x: point.x, y: point.y };
}

export function useCutting({ svgRef, onCut, onSelect }: CuttingOptions) {
  const [activeRegion, setActiveRegion] = useState<string | null>(null);
  const [path, setPath] = useState<Point[]>([]);
  const pathRef = useRef<Point[]>([]);
  const regionRef = useRef<string | null>(null);

  const append = useCallback((event: PointerEvent | ReactPointerEvent) => {
    const svg = svgRef.current;
    if (!svg || !regionRef.current) return;
    const samples = 'getCoalescedEvents' in event && typeof event.getCoalescedEvents === 'function'
      ? event.getCoalescedEvents()
      : [event];
    samples.forEach((sample) => {
      const point = toSvgPoint(svg, sample.clientX, sample.clientY);
      if (!point) return;
      const previous = pathRef.current.at(-1);
      if (!previous || Math.hypot(point.x - previous.x, point.y - previous.y) >= 2) {
        pathRef.current.push(point);
      }
    });
    setPath([...pathRef.current]);
  }, [svgRef]);

  const start = useCallback((event: ReactPointerEvent, regionId: string) => {
    if (event.button !== 0 || !svgRef.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    onSelect(regionId);
    regionRef.current = regionId;
    setActiveRegion(regionId);
    const point = toSvgPoint(svgRef.current, event.clientX, event.clientY);
    pathRef.current = point ? [point] : [];
    setPath(pathRef.current);
  }, [onSelect, svgRef]);

  const move = useCallback((event: ReactPointerEvent) => {
    if (!regionRef.current) return;
    event.preventDefault();
    append(event);
  }, [append]);

  const finish = useCallback((event: ReactPointerEvent) => {
    if (!regionRef.current) return;
    append(event);
    const completed = [...pathRef.current];
    const regionId = regionRef.current;
    regionRef.current = null;
    setActiveRegion(null);
    setPath([]);
    pathRef.current = [];
    if (completed.length >= 2) onCut(regionId, completed);
  }, [append, onCut]);

  const cancel = useCallback(() => {
    regionRef.current = null;
    pathRef.current = [];
    setActiveRegion(null);
    setPath([]);
  }, []);

  return { activeRegion, path, start, move, finish, cancel };
}
