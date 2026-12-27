"use client";

import { Select as Primitive } from "@base-ui/react/select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type SelectOption = {
  value: string;
  label: string;
};

export function SelectMenu({
  value,
  options,
  onValueChange,
  ariaLabel,
  className,
  disabled,
}: {
  value: string;
  options: readonly SelectOption[];
  onValueChange: (value: string) => void;
  ariaLabel: string;
  className?: string;
  disabled?: boolean;
}) {
  const current = options.find((item) => item.value === value);

  return (
    <Primitive.Root
      value={value}
      disabled={disabled}
      onValueChange={(next) => {
        if (typeof next === "string") onValueChange(next);
      }}
    >
      <Primitive.Trigger
        aria-label={ariaLabel}
        className={cn(
          "select-trigger press inline-flex min-h-11 shrink-0 items-center justify-between gap-2 rounded-xl border border-line bg-panel px-3.5 text-sm font-semibold text-foreground tabular disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        <Primitive.Value>{current?.label ?? value}</Primitive.Value>
        <Primitive.Icon className="select-chevron flex items-center text-muted" aria-hidden="true">
          <ChevronDown size={16} />
        </Primitive.Icon>
      </Primitive.Trigger>
      <Primitive.Portal>
        <Primitive.Positioner sideOffset={6} align="start" alignItemWithTrigger={false} className="z-50">
          <Primitive.Popup className="select-popup min-w-[max(7.25rem,var(--anchor-width))] rounded-xl border border-line bg-panel p-1.5">
            <Primitive.List className="grid gap-0.5">
              {options.map((opt) => (
                <Primitive.Item
                  key={opt.value}
                  value={opt.value}
                  className="select-item flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 text-sm font-medium text-foreground tabular outline-none select-none"
                >
                  <Primitive.ItemText>{opt.label}</Primitive.ItemText>
                  <Primitive.ItemIndicator className="flex items-center text-accent">
                    <Check size={15} />
                  </Primitive.ItemIndicator>
                </Primitive.Item>
              ))}
            </Primitive.List>
          </Primitive.Popup>
        </Primitive.Positioner>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
