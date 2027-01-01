"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { useOptimistic, useState, useTransition } from "react";
import type { Link } from "@/lib/links";
import { Cover } from "../cover";
import { GripIcon } from "../icons";
import { deleteLink, saveOrder } from "./actions";

/** The heading of the second section is a part of the list. Links above it are pinned. */
const LATEST = "latest";

type Props = { pinned: Link[]; latest: Link[]; onEdit: (link: Link) => void };

export function LinkList({ pinned, latest, onEdit }: Props) {
  const links = new Map([...pinned, ...latest].map((link) => [link.id, link]));
  // Shows a change right away, and goes back to the saved order when it couldn't be saved.
  const [list, setList] = useOptimistic([...pinned.map(({ id }) => id), LATEST, ...latest.map(({ id }) => id)]);
  const [saving, startTransition] = useTransition();
  /** An error message, "" when the last change was saved, or null before the first one. */
  const [error, setError] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function save(next: string[]) {
    const heading = next.indexOf(LATEST);
    startTransition(async () => {
      setList(next);
      try {
        setError((await saveOrder({ pinned: next.slice(0, heading), latest: next.slice(heading + 1) })) ?? "");
      } catch {
        setError("Couldn't save the order. Check your connection and try again.");
      }
    });
  }

  function drop({ active, over }: DragEndEvent) {
    if (!over || over.id === active.id) return;
    save(arrayMove(list, list.indexOf(String(active.id)), list.indexOf(String(over.id))));
  }

  /** A pinned link goes to the top. An unpinned one goes back to where its age puts it. */
  function pin(link: Link) {
    const rest = list.filter((id) => id !== link.id);
    if (list.indexOf(link.id) > list.indexOf(LATEST)) return save([link.id, ...rest]);
    const older = rest.findIndex(
      (id, index) => index > rest.indexOf(LATEST) && (links.get(id)?.createdAt ?? Infinity) < link.createdAt,
    );
    rest.splice(older < 0 ? rest.length : older, 0, link.id);
    save(rest);
  }

  const name = (id: UniqueIdentifier) => links.get(String(id))?.title ?? "the heading Latest";
  const announcements = {
    onDragStart: ({ active }: { active: { id: UniqueIdentifier } }) => `Picked up ${name(active.id)}.`,
    onDragOver: ({ over }: { over: { id: UniqueIdentifier } | null }) =>
      over ? `Now at the place of ${name(over.id)}.` : undefined,
    onDragEnd: ({ active }: { active: { id: UniqueIdentifier } }) => `Put down ${name(active.id)}.`,
    onDragCancel: ({ active }: { active: { id: UniqueIdentifier } }) => `${name(active.id)} stays where it was.`,
  };

  return (
    <>
      <p className="hint order-hint">Drag the dots to change the order. Visitors see the same order.</p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="rows-top">
        <h2 className="rows-title">Viral pins</h2>
        <p className="hint" role="status">
          {saving ? "Saving…" : error === "" && "Saved"}
        </p>
      </div>
      <DndContext
        id="order"
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={drop}
        accessibility={{ announcements }}
      >
        <SortableContext items={list} strategy={verticalListSortingStrategy}>
          <ul className="rows">
            {list.map((id, index) => {
              const link = links.get(id);
              if (id === LATEST) return <LatestHeading key={id} nothingPinned={index === 0} />;
              if (!link) return null;
              return (
                <Row
                  key={id}
                  link={link}
                  pinned={index < list.indexOf(LATEST)}
                  onPin={() => pin(link)}
                  onEdit={() => onEdit(link)}
                />
              );
            })}
          </ul>
        </SortableContext>
      </DndContext>
    </>
  );
}

/** Where an item of the list is, while another one is dragged past it. */
function moved({ transform, transition }: Pick<ReturnType<typeof useSortable>, "transform" | "transition">) {
  return { transform: transform ? `translateY(${transform.y}px)` : undefined, transition };
}

function LatestHeading({ nothingPinned }: { nothingPinned: boolean }) {
  const place = useSortable({ id: LATEST, disabled: { draggable: true } });
  return (
    <li ref={place.setNodeRef} className="rows-heading" style={moved(place)}>
      {nothingPinned && <p className="hint">Nothing pinned yet. Tap Pin on a link, or drag it up here.</p>}
      <h2 className="rows-title">Latest</h2>
    </li>
  );
}

type RowProps = { link: Link; pinned: boolean; onPin: () => void; onEdit: () => void };

function Row({ link, pinned, onPin, onEdit }: RowProps) {
  const { attributes, listeners, setActivatorNodeRef, isDragging, ...place } = useSortable({ id: link.id });
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/go/${link.id}`);
      setNote("Copied");
    } catch {
      setNote("Couldn't copy");
    }
    setTimeout(() => setNote(""), 2000);
  }

  function remove() {
    if (!window.confirm(`Delete “${link.title}”? It will disappear from the user page.`)) return;
    startTransition(async () => {
      try {
        setNote((await deleteLink(link.id)) ?? "");
      } catch {
        setNote("Couldn't delete. Try again.");
      }
    });
  }

  return (
    <li ref={place.setNodeRef} className={isDragging ? "dragging" : undefined} style={moved(place)}>
      <Cover link={link} />
      <div className="link-text">
        <strong>{link.title}</strong>
        {link.url && (
          <a href={link.url} target="_blank" rel="noopener">
            {link.url}
          </a>
        )}
        {link.file && (
          <a href={link.file.url} target="_blank" rel="noopener">
            {link.file.name}
          </a>
        )}
      </div>
      <button
        ref={setActivatorNodeRef}
        className="grip"
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Move ${link.title}`}
      >
        <GripIcon />
      </button>
      <div className="row-actions">
        <button
          className="text-button"
          type="button"
          onClick={onPin}
          aria-label={`${pinned ? "Unpin" : "Pin"} ${link.title}`}
        >
          {pinned ? "Unpin" : "Pin"}
        </button>
        <button className="text-button" type="button" onClick={copy} aria-label={`Copy share link for ${link.title}`}>
          Copy share link
        </button>
        <button className="text-button" type="button" onClick={onEdit} aria-label={`Edit ${link.title}`}>
          Edit
        </button>
        <button
          className="text-button danger"
          type="button"
          onClick={remove}
          disabled={pending}
          aria-label={`Delete ${link.title}`}
        >
          {pending ? "Deleting…" : "Delete"}
        </button>
        <span role="status">{note}</span>
      </div>
    </li>
  );
}
