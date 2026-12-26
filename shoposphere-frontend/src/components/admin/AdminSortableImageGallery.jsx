import { useState } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  rectSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

function sortableId(entry, position) {
  return `g-${position}-${entry.kind}-${entry.index}`;
}

function GalleryThumbContent({ src, position, badgeNew, onThumbClick }) {
  return (
    <>
      {position === 0 ? (
        <span className="absolute top-1 left-1 z-10 px-1.5 py-0.5 rounded bg-black/85 text-white text-[10px] font-semibold">
          Main
        </span>
      ) : null}
      <img
        src={src}
        alt=""
        className={`h-full w-full object-cover ${onThumbClick ? "cursor-crosshair" : "pointer-events-none"}`}
        draggable={false}
        onClick={onThumbClick}
      />
      {badgeNew ? (
        <span className="absolute bottom-1 right-1 z-10 rounded bg-emerald-600/90 px-1 py-0.5 text-[9px] font-bold text-white">
          New
        </span>
      ) : null}
    </>
  );
}

function SortableGalleryThumb({ id, src, position, onRemove, badgeNew, onThumbClick }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition: isDragging ? undefined : transition,
    opacity: isDragging ? 0 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`relative aspect-square w-20 sm:w-24 shrink-0 rounded-lg overflow-hidden border bg-neutral-100 group ${
        position === 0 ? "ring-2 ring-pink-500 border-pink-400" : "border-neutral-200"
      }`}
    >
      <button
        type="button"
        className="absolute bottom-1 left-1 z-20 flex h-7 w-7 items-center justify-center rounded-md bg-neutral-800/90 text-white cursor-grab active:cursor-grabbing touch-none"
        aria-label="Drag to reorder"
        {...attributes}
        {...listeners}
      >
        <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path d="M8 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm0 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm0 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm12-12a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm0 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0zm0 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0z" />
        </svg>
      </button>
      <GalleryThumbContent src={src} position={position} badgeNew={badgeNew} onThumbClick={onThumbClick} />
      <button
        type="button"
        onClick={onRemove}
        className="absolute top-1 right-1 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity"
        aria-label="Remove image"
      >
        ×
      </button>
    </div>
  );
}

/**
 * @param {{
 *   galleryOrder: { kind: 'existing' | 'new', index: number }[],
 *   onGalleryOrderChange: (order: unknown[]) => void,
 *   resolveSrc: (entry: { kind: string, index: number }) => string | null | undefined,
 *   onRemoveEntry: (entry: { kind: string, index: number }) => void,
 *   onThumbClick?: (entry: { kind: string, index: number }, event: React.MouseEvent) => void,
 *   className?: string,
 * }} props
 */
export default function AdminSortableImageGallery({
  galleryOrder,
  onGalleryOrderChange,
  resolveSrc,
  onRemoveEntry,
  onThumbClick,
  className = "",
}) {
  const [activeId, setActiveId] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const items = (galleryOrder || [])
    .map((entry, position) => {
      const src = resolveSrc(entry);
      if (!src) return null;
      return { entry, position, id: sortableId(entry, position), src };
    })
    .filter(Boolean);

  const ids = items.map((item) => item.id);
  const activeItem = items.find((item) => item.id === activeId);

  const handleDragEnd = (event) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over || active.id === over.id) return;
    const oldIndex = ids.indexOf(active.id);
    const newIndex = ids.indexOf(over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    onGalleryOrderChange(arrayMove(galleryOrder, oldIndex, newIndex));
  };

  if (!items.length) return null;

  return (
    <div className={className}>
      <p className="text-[11px] text-neutral-500 mb-2 font-medium">
        Drag by the grip icon to reorder. The first image is the main photo on the storefront.
      </p>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={(e) => setActiveId(String(e.active.id))}
        onDragCancel={() => setActiveId(null)}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={ids} strategy={rectSortingStrategy}>
          <div className="flex flex-wrap gap-2">
            {items.map(({ entry, position, id, src }) => (
              <SortableGalleryThumb
                key={id}
                id={id}
                src={src}
                position={position}
                badgeNew={entry.kind === "new"}
                onRemove={() => onRemoveEntry(entry)}
                onThumbClick={onThumbClick ? (e) => onThumbClick(entry, e) : undefined}
              />
            ))}
          </div>
        </SortableContext>
        <DragOverlay dropAnimation={{ duration: 180, easing: "ease-out" }}>
          {activeItem ? (
            <div className="relative aspect-square w-20 sm:w-24 shrink-0 rounded-lg overflow-hidden border-2 border-pink-500 bg-white shadow-lg ring-2 ring-pink-300">
              <GalleryThumbContent
                src={activeItem.src}
                position={activeItem.position}
                badgeNew={activeItem.entry.kind === "new"}
              />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}