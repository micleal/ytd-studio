import { useEffect, useMemo, useRef, useState } from "react";

import { Combobox as ComboboxPrimitive } from "@base-ui/react/combobox";
import { Check, ChevronsUpDown, Search, X } from "lucide-react";

import { ScrollArea } from "@ytd/ui/components/scroll-area";
import { cn } from "@ytd/ui/lib/utils";

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
}

export interface ComboboxOptionGroup {
  label: string;
  options: ComboboxOption[];
}

interface ComboboxMultiSelectProps {
  groups: ComboboxOptionGroup[];
  value: string[];
  onValueChange: (value: string[]) => void;
  placeholder?: string;
  emptyText?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}

export function ComboboxMultiSelect({
  groups,
  value,
  onValueChange,
  placeholder = "Add items...",
  emptyText = "No items found.",
  ariaLabel = "Select items",
  disabled = false,
  className,
}: ComboboxMultiSelectProps) {
  const anchorRef = useRef<HTMLDivElement>(null);
  const optionsByValue = useMemo(
    () =>
      new Map(
        groups.flatMap((group) =>
          group.options.map((option) => [option.value, option] as const),
        ),
      ),
    [groups],
  );
  const values = groups.flatMap((group) =>
    group.options.map((option) => option.value),
  );
  const availableGroups = groups.filter((group) => group.options.length > 0);

  return (
    <ComboboxPrimitive.Root
      items={values}
      multiple
      value={value}
      onValueChange={onValueChange}
      itemToStringLabel={(optionValue) =>
        optionsByValue.get(optionValue)?.label ?? optionValue
      }
      itemToStringValue={(optionValue) => optionValue}
      disabled={disabled || values.length === 0}
    >
      <ComboboxPrimitive.Chips
        ref={anchorRef}
        aria-label={ariaLabel}
        className={cn(
          "border-input bg-background focus-within:border-ring focus-within:ring-ring/50 dark:bg-input/30 flex max-h-24 min-h-9 w-full flex-wrap items-center gap-1.5 overflow-y-auto rounded-md border px-2 py-1 text-sm shadow-xs transition-[color,box-shadow] focus-within:ring-[3px] data-disabled:cursor-not-allowed data-disabled:opacity-50",
          className,
        )}
      >
        <ComboboxPrimitive.Value>
          {(selectedValues: readonly string[]) =>
            selectedValues.map((selectedValue) => {
              const option = optionsByValue.get(selectedValue);
              const label = option?.label ?? selectedValue;
              return (
                <ComboboxPrimitive.Chip
                  key={selectedValue}
                  aria-label={label}
                  className="bg-muted text-foreground flex h-6 max-w-full items-center gap-1 rounded-sm px-1.5 text-xs font-medium"
                >
                  <span className="truncate">{label}</span>
                  <ComboboxPrimitive.ChipRemove
                    aria-label={`Remove ${label}`}
                    className="text-muted-foreground hover:bg-background hover:text-foreground focus-visible:ring-ring -mr-1 flex size-5 shrink-0 items-center justify-center rounded-sm outline-none focus-visible:ring-2"
                  >
                    <X className="size-3" />
                  </ComboboxPrimitive.ChipRemove>
                </ComboboxPrimitive.Chip>
              );
            })
          }
        </ComboboxPrimitive.Value>
        <ComboboxPrimitive.Input
          aria-label={ariaLabel}
          placeholder={placeholder}
          className="placeholder:text-muted-foreground h-6 min-w-36 flex-1 bg-transparent px-1 text-xs outline-none disabled:cursor-not-allowed"
        />
      </ComboboxPrimitive.Chips>

      <ComboboxPrimitive.Portal>
        <ComboboxPrimitive.Positioner
          anchor={anchorRef}
          sideOffset={5}
          align="start"
          className="z-50 outline-none"
        >
          <ComboboxPrimitive.Popup className="group/combobox-content bg-popover text-popover-foreground ring-foreground/10 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 relative max-h-80 w-(--anchor-width) min-w-64 overflow-hidden rounded-md border shadow-md ring-1">
            <ComboboxPrimitive.Empty className="text-muted-foreground hidden w-full justify-center px-3 py-6 text-center text-xs group-data-empty/combobox-content:flex">
              {emptyText}
            </ComboboxPrimitive.Empty>
            <ComboboxPrimitive.List className="max-h-80 overflow-y-auto p-1 data-empty:p-0">
              {availableGroups.map((group, index) => (
                <div key={group.label}>
                  {index > 0 && (
                    <ComboboxPrimitive.Separator className="bg-border -mx-1 my-1 h-px" />
                  )}
                  <ComboboxPrimitive.Group
                    items={group.options.map((option) => option.value)}
                  >
                    <ComboboxPrimitive.GroupLabel className="text-muted-foreground px-2 py-1.5 text-[10px] font-semibold tracking-wide uppercase">
                      {group.label}
                    </ComboboxPrimitive.GroupLabel>
                    <ComboboxPrimitive.Collection>
                      {(optionValue: string) => {
                        const option = optionsByValue.get(optionValue);
                        return (
                          <ComboboxPrimitive.Item
                            key={optionValue}
                            value={optionValue}
                            className="data-highlighted:bg-accent data-highlighted:text-accent-foreground relative flex w-full cursor-default items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-xs outline-none select-none data-disabled:pointer-events-none data-disabled:opacity-50"
                          >
                            <span className="min-w-0 flex-1 truncate">
                              {option?.label ?? optionValue}
                            </span>
                            <ComboboxPrimitive.ItemIndicator className="absolute right-2 flex size-4 items-center justify-center">
                              <Check className="size-3.5" />
                            </ComboboxPrimitive.ItemIndicator>
                          </ComboboxPrimitive.Item>
                        );
                      }}
                    </ComboboxPrimitive.Collection>
                  </ComboboxPrimitive.Group>
                </div>
              ))}
            </ComboboxPrimitive.List>
          </ComboboxPrimitive.Popup>
        </ComboboxPrimitive.Positioner>
      </ComboboxPrimitive.Portal>
    </ComboboxPrimitive.Root>
  );
}

interface ComboboxProps {
  options: ComboboxOption[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  id?: string;
  className?: string;
}

export function Combobox({
  options,
  value,
  onValueChange,
  placeholder = "Select an option...",
  searchPlaceholder = "Search...",
  emptyText = "No results found.",
  id,
  className,
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selected = options.find((opt) => opt.value === value);

  const filtered = query.trim()
    ? options.filter(
        (opt) =>
          opt.label.toLowerCase().includes(query.toLowerCase()) ||
          opt.value.toLowerCase().includes(query.toLowerCase()),
      )
    : options;

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  const handleToggle = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next) {
        setQuery("");
        setHighlightedIndex(0);
        requestAnimationFrame(() => searchInputRef.current?.focus());
      }
      return next;
    });
  };

  const handleSelect = (optionValue: string) => {
    onValueChange(optionValue);
    setOpen(false);
    setQuery("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filtered.length > 0 ? (prev + 1) % filtered.length : 0,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) =>
        filtered.length > 0
          ? (prev - 1 + filtered.length) % filtered.length
          : 0,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filtered[highlightedIndex];
      if (target) handleSelect(target.value);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={handleToggle}
        className="border-input ring-offset-background placeholder:text-muted-foreground focus:ring-ring flex h-9 w-full cursor-pointer items-center justify-between rounded-md border bg-transparent px-3 py-2 text-sm whitespace-nowrap shadow-xs focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className={cn("truncate", !selected && "text-muted-foreground")}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
      </button>

      {open && (
        <div className="bg-popover text-popover-foreground absolute top-full right-0 left-0 z-50 mt-1 overflow-hidden rounded-md border shadow-md">
          <div className="flex items-center border-b px-2.5">
            <Search className="mr-2 h-3.5 w-3.5 shrink-0 opacity-50" />
            <input
              ref={searchInputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHighlightedIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder={searchPlaceholder}
              className="placeholder:text-muted-foreground flex h-8 w-full bg-transparent py-1.5 text-sm outline-none"
            />
          </div>

          <ScrollArea className="max-h-52">
            <div role="listbox" className="p-1">
              {filtered.length === 0 ? (
                <div className="text-muted-foreground py-4 text-center text-xs">
                  {emptyText}
                </div>
              ) : (
                filtered.map((option, idx) => {
                  const isSelected = option.value === value;
                  const isHighlighted = idx === highlightedIndex;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onClick={() => handleSelect(option.value)}
                      className={cn(
                        "relative flex w-full cursor-pointer items-center justify-between rounded-sm px-2 py-1.5 text-left text-sm transition-colors outline-none select-none",
                        isHighlighted && "bg-accent text-accent-foreground",
                      )}
                    >
                      <span className="truncate">{option.label}</span>
                      {isSelected && (
                        <Check className="text-primary h-4 w-4 shrink-0" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </ScrollArea>
        </div>
      )}
    </div>
  );
}
