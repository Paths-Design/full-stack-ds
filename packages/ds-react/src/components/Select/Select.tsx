// @generated:start imports
import { type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode, useId, useState } from "react";
import { Stack } from "../../primitives";
import { useSelect } from "./useSelect";
import "./Select.css";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type SelectSize = "sm" | "md" | "lg";

export type SelectOption = { value: string; label: string; disabled?: boolean };
// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
export interface SelectProps extends Omit<HTMLAttributes<HTMLDivElement>, "ariaDescribedby" | "children" | "className" | "data-testid" | "defaultOpen" | "defaultValue" | "disabled" | "empty" | "filterFn" | "multiple" | "onChange" | "onOpenChange" | "open" | "options" | "placeholder" | "position" | "searchLabel" | "searchable" | "size" | "triggerLabel" | "value"> {
  options: SelectOption[];
  value?: string | string[];
  defaultValue?: string | string[];
  onChange?: (value: string | string[]) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  multiple?: boolean;
  disabled?: boolean;
  triggerLabel: string;
  size?: SelectSize;
  filterFn?: (option: SelectOption, searchTerm: string) => boolean;
  searchable?: boolean;
  empty?: boolean;
  placeholder?: string;
  searchLabel: string;
  ariaDescribedby?: string;
  position?: string;
  className?: string;
  "data-testid"?: string;
}
// @generated:end

// @generated:start subcomponents
export interface SelectTriggerProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children?: ReactNode;
  className?: string;
  "data-testid"?: string;
}

export function SelectTrigger({
  children,
  className,
  "data-testid": testId,
  ...rest
}: SelectTriggerProps) {
  const classNames = ["select__trigger", className].filter(Boolean).join(" ");
  return (
    <Stack {...rest} as="button" role="combobox" className={classNames} data-testid={testId}>
      {children}
    </Stack>
  );
}

export interface SelectContentProps {
  children?: ReactNode;
  className?: string;
  "data-testid"?: string;
}

export function SelectContent({
  children,
  className,
  "data-testid": testId,
}: SelectContentProps) {
  const classNames = ["select__content", className].filter(Boolean).join(" ");
  return (
    <Stack role="listbox" className={classNames} data-testid={testId}>
      {children}
    </Stack>
  );
}

export interface SelectOptionProps extends HTMLAttributes<HTMLElement> {
  children?: ReactNode;
  className?: string;
  "data-testid"?: string;
}

export function SelectOption({
  children,
  className,
  "data-testid": testId,
  ...rest
}: SelectOptionProps) {
  const classNames = ["select__option", className].filter(Boolean).join(" ");
  return (
    <Stack {...rest} as="li" role="option" className={classNames} data-testid={testId}>
      {children}
    </Stack>
  );
}
// @generated:end

// @generated:start component
export function Select({
  value: controlledValue,
  defaultValue,
  onChange,
  open: controlledOpen,
  defaultOpen = true,
  onOpenChange,
  size = "md",
  position,
  disabled,
  className,
  "data-testid": testId,
  options,
  multiple,
  triggerLabel,
  filterFn,
  searchable,
  empty,
  placeholder,
  searchLabel,
  ariaDescribedby,
  id: controlId,
  "aria-label": controlLabel,
  "aria-labelledby": controlLabelledBy,
  "aria-describedby": controlDescribedBy,
  ...rest
}: SelectProps) {
  const { panelRef, anchorRef, selection, setSelection, open, setOpen, handleTriggerKeydown, handleContentKeydown, handleOptionKeydown } = useSelect({
    value: controlledValue,
    defaultValue,
    onChange,
    open: controlledOpen,
    defaultOpen,
    onOpenChange,
    multiple,
  });

  const [collectionQuery, setCollectionQuery] = useState("");
  const visibleItems = (!searchable || !collectionQuery.trim() ? options : (options ?? []).filter(item => filterFn ? filterFn(item, collectionQuery) : item.label.toLocaleLowerCase().includes(collectionQuery.trim().toLocaleLowerCase())));
  const classNames = [
    "select",
    size && `select--${size}`,
    position && `select--${position}`,
    open && "select--open",
    disabled && "select--disabled",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const instanceId = useId();

  return (
  <Stack layout="native" className={`${classNames}`} data-testid={testId} data-fsds-component="select" data-fsds-box="" {...rest}>
    <button className="select__trigger" type="button" role="combobox" aria-haspopup="listbox" onClick={() => setOpen(!open)} onKeyDown={handleTriggerKeydown} id={controlId} aria-labelledby={controlLabelledBy} disabled={disabled} aria-label={controlLabel ?? triggerLabel} aria-describedby={controlDescribedBy ?? ariaDescribedby} aria-expanded={open} ref={element => { anchorRef.current = element; }} aria-controls={open ? `${instanceId}-content` : undefined}>
      <span className="select__text">
        {((options || []).filter(option => (Array.isArray(selection) ? selection : [selection]).includes(option.value)).map(option => option.label).join(', ') || placeholder)}
      </span>
    </button>
    {open ? (
      <div className="select__content" role="listbox" onKeyDown={handleContentKeydown} tabIndex={-1} ref={panelRef} id={`${instanceId}-content`}>
        {searchable ? (
          <div className="select__search">
            <input className="select__searchInput" value={collectionQuery} onChange={event => setCollectionQuery(event.currentTarget.value)} type="text" aria-label={searchLabel} disabled={disabled} />
          </div>
        ) : null}
        <div className="select__options">
          {(visibleItems ?? []).map((item, index) => (
            <button className="select__option" role="option" type="button" onClick={() => setSelection(multiple ? ((Array.isArray(selection) ? selection : selection == null ? [] : [selection]).includes(item.value) ? (Array.isArray(selection) ? selection : selection == null ? [] : [selection]).filter((v) => v !== item.value) : [...(Array.isArray(selection) ? selection : selection == null ? [] : [selection]), item.value]) : item.value)} onKeyDown={(event) => handleOptionKeydown(event, item.value)} tabIndex={-1} aria-selected={(Array.isArray(selection) ? selection.includes(item.value) : item.value === selection)} data-value={item.value} disabled={item.disabled} aria-disabled={item.disabled} key={index}>
              <span>
                {item.label}
              </span>
            </button>
          ))}
        </div>
        {empty ? (
          <div className="select__emptyState" />
        ) : null}
      </div>
    ) : null}
  </Stack>
  );
}
// @generated:end

// @custom:start trailing

// @custom:end
