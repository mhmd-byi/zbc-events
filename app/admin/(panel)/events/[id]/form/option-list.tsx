"use client";

import { XIcon } from "lucide-react";
import { DragHandle, SortableList } from "@/components/sortable-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Question } from "@/lib/registration-form";

type Option = Question["options"][number];

/** The choices of a question, in the order people will see them. */
export function OptionList({
  options,
  onChange,
}: {
  options: Option[];
  onChange: (options: Option[]) => void;
}) {
  return (
    <SortableList
      items={options}
      onReorder={onChange}
      noun="option"
      nameOf={(option, position) => option.label || `Option ${position}`}
      className="flex flex-col gap-2"
      renderItem={(option, i, handle) => (
        <div className="flex items-center gap-1">
          <DragHandle handle={handle} label={`Move option ${i + 1}`} />
          <Input
            aria-label={`Option ${i + 1}`}
            placeholder={`Option ${i + 1}`}
            value={option.label}
            onChange={(e) =>
              onChange(
                options.map((o) =>
                  o.id === option.id ? { ...o, label: e.target.value } : o,
                ),
              )
            }
            // Lifted off the card while it is being moved.
            className={handle.dragging ? "shadow-(--glass-shadow)" : undefined}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove option ${i + 1}`}
            onClick={() => onChange(options.filter((o) => o.id !== option.id))}
          >
            <XIcon />
          </Button>
        </div>
      )}
    />
  );
}
