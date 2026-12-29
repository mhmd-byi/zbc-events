"use client";

import { Select as SelectPrimitive } from "@base-ui/react/select";
import { cn } from "cn";
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";

export type SelectOption = { value: string; label: string };

/**
 * A dropdown whose menu is a pane of glass, like the rest of the app, on every
 * device. "" means nothing is chosen yet, unless an option has that value.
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
  const chosen =
    value === "" && !options.some((option) => option.value === "")
      ? null
      : value;

  return (
    <SelectPrimitive.Root
      items={options}
      value={chosen}
      onValueChange={(next) => onValueChange(next ?? "")}
      disabled={disabled}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        className={cn(
          "flex h-11 w-fit min-w-40 items-center justify-between gap-2 rounded-[0.875rem] border border-input bg-(--field-bg) pr-3 pl-3.5 text-left text-base transition-[color,box-shadow,border-color] outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-popup-open:border-ring md:h-10",
          className,
        )}
      >
        <SelectPrimitive.Value
          placeholder={placeholder}
          className="truncate data-placeholder:text-muted-foreground"
        />
        <SelectPrimitive.Icon className="shrink-0 text-muted-foreground">
          <ChevronsUpDownIcon className="size-4" aria-hidden="true" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner
          sideOffset={6}
          alignItemWithTrigger={false}
          className="z-50 outline-none"
        >
          <SelectPrimitive.Popup className="glass max-h-[min(var(--available-height),22rem)] min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto rounded-[1.25rem] p-1.5 [--glass-fill:var(--glass-bg-strong)] transition-[opacity,scale] duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0 motion-reduce:transition-none">
            <SelectPrimitive.List>
              {options.map((option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  className="grid cursor-default grid-cols-[1rem_1fr] items-center gap-2 rounded-[0.75rem] py-2 pr-3 pl-2.5 text-[0.9375rem] outline-none select-none data-disabled:opacity-50 data-highlighted:bg-foreground/[0.07]"
                >
                  <SelectPrimitive.ItemIndicator className="col-start-1 text-primary">
                    <CheckIcon className="size-4" aria-hidden="true" />
                  </SelectPrimitive.ItemIndicator>
                  <SelectPrimitive.ItemText className="col-start-2">
                    {option.label}
                  </SelectPrimitive.ItemText>
                </SelectPrimitive.Item>
              ))}
            </SelectPrimitive.List>
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
