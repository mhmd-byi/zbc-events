"use client";

import {
  closestCenter,
  DndContext,
  type DraggableAttributes,
  type DraggableSyntheticListeners,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  restrictToParentElement,
  restrictToVerticalAxis,
} from "@dnd-kit/modifiers";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVerticalIcon } from "lucide-react";
import { type ReactNode, useId } from "react";

/** What an item's drag handle needs. Pass it to <DragHandle>. */
export type Handle = {
  ref: (element: HTMLElement | null) => void;
  attributes: DraggableAttributes;
  listeners: DraggableSyntheticListeners;
  dragging: boolean;
};

/**
 * A list people reorder by dragging each item's handle, or by focusing the
 * handle and using Space and the arrow keys. Screen readers hear each move.
 */
export function SortableList<T extends { id: string }>({
  items,
  onReorder,
  noun,
  nameOf,
  className,
  renderItem,
}: {
  items: T[];
  onReorder: (items: T[]) => void;
  /** What one item is called: "option", "question". */
  noun: string;
  /** How a screen reader names the item at this position (from 1). */
  nameOf: (item: T, position: number) => string;
  className?: string;
  renderItem: (item: T, index: number, handle: Handle) => ReactNode;
}) {
  // A stable id, so the server and browser agree on the drag hints' ids.
  const id = useId();
  const sensors = useSensors(
    // Only a real movement starts a drag, not a click on the handle.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const position = (itemId: UniqueIdentifier) =>
    items.findIndex((item) => item.id === itemId) + 1;
  const name = (itemId: UniqueIdentifier) => {
    const at = position(itemId);
    return at ? nameOf(items[at - 1], at) : noun;
  };
  const of = `of ${items.length}`;

  function moved({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    onReorder(arrayMove(items, position(active.id) - 1, position(over.id) - 1));
  }

  if (items.length === 0) return null;

  return (
    <DndContext
      id={id}
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      onDragEnd={moved}
      accessibility={{
        screenReaderInstructions: {
          draggable: `To move this ${noun}, press Space, use the up and down arrow keys, then press Space again. Press Escape to cancel.`,
        },
        announcements: {
          onDragStart: ({ active }) =>
            `Picked up ${name(active.id)}, position ${position(active.id)} ${of}.`,
          onDragOver: ({ active, over }) =>
            over
              ? `${name(active.id)} is at position ${position(over.id)} ${of}.`
              : undefined,
          onDragEnd: ({ active, over }) =>
            over
              ? `${name(active.id)} moved to position ${position(over.id)} ${of}.`
              : `${name(active.id)} dropped.`,
          onDragCancel: ({ active }) => `${name(active.id)} was not moved.`,
        },
      }}
    >
      <SortableContext
        items={items.map((item) => item.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className={className}>
          {items.map((item, index) => (
            <SortableItem key={item.id} id={item.id}>
              {(handle) => renderItem(item, index, handle)}
            </SortableItem>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

function SortableItem({
  id,
  children,
}: {
  id: string;
  children: (handle: Handle) => ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      // Drawn above the others while it moves.
      className={isDragging ? "relative z-10" : undefined}
    >
      {children({
        ref: setActivatorNodeRef,
        attributes,
        listeners,
        dragging: isDragging,
      })}
    </div>
  );
}

/** The grip people drag an item by. */
export function DragHandle({ handle, label }: { handle: Handle; label: string }) {
  return (
    <button
      type="button"
      ref={handle.ref}
      {...handle.attributes}
      {...handle.listeners}
      aria-label={label}
      className="flex size-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing"
    >
      <GripVerticalIcon className="size-4" aria-hidden="true" />
    </button>
  );
}
