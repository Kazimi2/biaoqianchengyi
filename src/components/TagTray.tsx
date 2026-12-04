import type { PointerEvent as ReactPointerEvent } from 'react';
import { CATEGORY_LABELS } from '../domain/rules';
import type { Category, GarmentDraft, TagDefinition } from '../types';

interface TagTrayProps {
  tags: TagDefinition[];
  draft: GarmentDraft;
  selectedTagId: string | null;
  onDragStart: (event: ReactPointerEvent, tagId: string, text: string) => void;
}

const order: Category[] = ['appearance', 'personality', 'identity', 'hobby'];

export function TagTray({ tags, draft, selectedTagId, onDragStart }: TagTrayProps) {
  const used = new Set(Object.values(draft.placements).map((placement) => placement.tagId));
  return (
    <div className="tag-tray" aria-label="本次走访的标签盘">
      {order.map((category) => (
        <section className="tag-group" key={category}>
          <header>
            <span>{CATEGORY_LABELS[category]}</span>
            <small>05</small>
          </header>
          <div className="tag-group-list">
            {tags.filter((tag) => tag.category === category).map((tag) => (
              <button
                type="button"
                key={tag.id}
                data-tag-id={tag.id}
                className={`tag-chip tag-${category} ${selectedTagId === tag.id ? 'is-selected' : ''} ${used.has(tag.id) ? 'is-used' : ''}`}
                aria-pressed={selectedTagId === tag.id}
                onPointerDown={(event) => onDragStart(event, tag.id, tag.text)}
                title={used.has(tag.id) ? `${tag.text}（已排版，可拖动换位）` : tag.text}
              >
                <span>{tag.text}</span>
                <i aria-hidden="true">{used.has(tag.id) ? '已用' : '+'}</i>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
