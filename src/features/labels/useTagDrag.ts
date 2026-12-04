import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

interface DragState {
  tagId: string;
  text: string;
  x: number;
  y: number;
  originX: number;
  originY: number;
  moved: boolean;
}

interface Options {
  onDrop: (tagId: string, regionId: string) => void;
  onSelect: (tagId: string) => void;
}

export function useTagDrag({ onDrop, onSelect }: Options) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const callbacks = useRef({ onDrop, onSelect });
  callbacks.current = { onDrop, onSelect };

  const update = (next: DragState | null) => {
    dragRef.current = next;
    setDrag(next);
  };

  useEffect(() => {
    if (!drag) return;
    const move = (event: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      event.preventDefault();
      update({
        ...current,
        x: event.clientX,
        y: event.clientY,
        moved: current.moved || Math.hypot(event.clientX - current.originX, event.clientY - current.originY) > 5,
      });
    };
    const up = (event: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      if (current.moved) {
        const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-region-id]');
        const regionId = target?.getAttribute('data-region-id');
        if (regionId) callbacks.current.onDrop(current.tagId, regionId);
      } else {
        callbacks.current.onSelect(current.tagId);
      }
      update(null);
    };
    const cancel = () => update(null);
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up, { once: true });
    window.addEventListener('pointercancel', cancel, { once: true });
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    };
  }, [drag?.tagId]);

  const begin = (event: ReactPointerEvent, tagId: string, text: string) => {
    if (event.button !== 0) return;
    event.preventDefault();
    update({ tagId, text, x: event.clientX, y: event.clientY, originX: event.clientX, originY: event.clientY, moved: false });
  };

  return { drag, begin };
}
