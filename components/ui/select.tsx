"use client";

import { Combobox } from "@base-ui/react/combobox";
import { cn } from "cn";
import { CheckIcon, ChevronsUpDownIcon, SearchIcon } from "lucide-react";

export type SelectOption = { value: string; label: string };

/**
 * A dropdown with a search field, whose menu is a pane of glass like the rest
 * of the app. "" means nothing is chosen yet, unless an option has that value.
 */
export function Select({
  value,
  onValueChange,
  options,
  placeholder = "Choose…",
  id,
  className,
  disabled,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  id?: string;
  className?: string;
  disabled?: boolean;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
}) {
  const labels = new Map(options.map((option) => [option.value, option.label]));
  const label = (item: string) => labels.get(item) ?? item;
  const chosen = value === "" && !labels.has("") ? null : value;

  return (
    <Combobox.Root
      items={options.map((option) => option.value)}
      value={chosen}
      onValueChange={(next: string | null) => onValueChange(next ?? "")}
      // Searching matches the words people see.
      itemToStringLabel={label}
      disabled={disabled}
    >
      <Combobox.Trigger
        id={id}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        className={cn(
          "flex h-11 w-fit min-w-40 items-center justify-between gap-2 rounded-[0.875rem] border border-input bg-(--field-bg) pr-3 pl-3.5 text-left text-base transition-[color,box-shadow,border-color] outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-popup-open:border-ring md:h-10",
          className,
        )}
      >
        <Combobox.Value>
          {(selected: string | null) =>
            selected === null ? (
              <span className="truncate text-muted-foreground">
                {placeholder}
              </span>
            ) : (
              <span className="truncate">{label(selected)}</span>
            )
          }
        </Combobox.Value>
        <Combobox.Icon className="shrink-0 text-muted-foreground">
          <ChevronsUpDownIcon className="size-4" aria-hidden="true" />
        </Combobox.Icon>
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={6} className="z-50 outline-none">
          <Combobox.Popup className="glass flex max-h-[min(var(--available-height),24rem)] w-(--anchor-width) min-w-56 origin-(--transform-origin) flex-col overflow-hidden rounded-[1.25rem] [--glass-fill:var(--glass-bg-strong)] transition-[opacity,scale] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
            <div className="relative p-1.5 pb-1">
              <SearchIcon
                className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              {/* 16 px text, so iPhones do not zoom in on it. */}
              <Combobox.Input
                placeholder="Search"
                aria-label="Search the choices"
                className="h-9 w-full rounded-[0.75rem] border border-input bg-(--field-bg) pr-3 pl-8 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring"
              />
            </div>
            <Combobox.Empty>
              <p className="px-4 py-3 text-[0.9375rem] text-muted-foreground">
                Nothing matches. Try other words.
              </p>
            </Combobox.Empty>
            <Combobox.List className="min-h-0 flex-1 overflow-y-auto p-1.5 pt-0.5 outline-none">
              {(item: string) => (
                <Combobox.Item
                  key={item}
                  value={item}
                  className="grid cursor-default grid-cols-[1rem_1fr] items-center gap-2 rounded-[0.75rem] py-2 pr-3 pl-2.5 text-[0.9375rem] outline-none select-none data-disabled:opacity-50 data-highlighted:bg-foreground/[0.07]"
                >
                  <Combobox.ItemIndicator className="col-start-1 text-primary">
                    <CheckIcon className="size-4" aria-hidden="true" />
                  </Combobox.ItemIndicator>
                  <span className="col-start-2">{label(item)}</span>
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
