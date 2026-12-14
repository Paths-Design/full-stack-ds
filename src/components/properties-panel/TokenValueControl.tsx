// TokenValueControl — app-specific control for a single token-backed value.
//
// It is NOT a new design-system primitive: it is composed entirely of the
// system's own outputs — the DS `Popover`, `Button`, `Input`, and the existing `TokenPicker`.
// Input preserves the native color well semantics. This is the shared editor for
// any value that resolves to a token: a box-model dimension, a radius, a fill
// color. The `◇` marker indicates the value is token-linked; clicking opens a
// popover with a literal editor (number stepper for dimensions, hex+swatch for
// colors) AND the token picker to rebind to a different token.
//
// "Resolve the value, but mark it linked with ◇" — the trigger shows the
// resolved literal (e.g. "8px" / "#d9292b"); the ◇ is filled when the slot has
// a resolvesTo binding, hollow when it's a raw literal override.

import { useState } from "react";
import { Button, Input, Popover } from "@fsds/react";
import type { FoundationToken } from "../../types/data";
import type { TokenProvenance } from "./control-derivation";
import { TokenPicker, type TokenPick } from "./TokenPicker";

export interface TokenValueControlProps {
  /** The resolved literal currently shown (e.g. "8px", "#d9292b"). */
  value: string;
  /** True when this value is currently bound to a token (drives ◇ fill). */
  linked: boolean;
  /**
   * Merge-layer provenance of the underlying row. Distinguishes "this
   * component authored this binding" (solid accent ◆) from values inherited
   * via the morphology profile or the box-model primitive — real, overridable
   * slots, but not component-authored design intent.
   */
  provenance?: TokenProvenance;
  /** True when the panel holds a raw literal override for this slot. */
  overridden?: boolean;
  /** "dimension" → number stepper; "color" → hex + swatch. */
  kind: "dimension" | "color";
  /** Commit a literal value edit. */
  onChange: (value: string) => void;
  /** Rebind to a token (the picker returns its resolved value + path). */
  onBindToken: (pick: TokenPick) => void;
  /** Palette for the picker. */
  foundationTokens: FoundationToken[];
  /** Step for the number stepper (default 1). */
  step?: number;
  /** Accessible name for the value, e.g. the slot it edits. */
  label: string;
  /** Compact trigger (used inside the dense box-model diagram). */
  compact?: boolean;
  /**
   * Restrict the rebind picker to a token-path family (e.g. /shape\.radius/ for
   * a radius control). Forwarded to TokenPicker.pathPattern.
   */
  pathPattern?: RegExp;
  title: string;
}

const DIM_RE = /^(-?\d*\.?\d+)([a-z%]*)$/i;

/** Split "12px" → [12, "px"]; falls back to [NaN, ""] for non-dimensional. */
function splitDimension(v: string): [number, string] {
  const m = DIM_RE.exec(v.trim());
  if (!m) return [NaN, ""];
  return [Number(m[1]), m[2] || ""];
}

function isHex(v: string): boolean {
  return /^#[0-9a-f]{3,8}$/i.test(v.trim());
}

export function TokenValueControl({
  value,
  linked,
  provenance,
  overridden,
  kind,
  onChange,
  onBindToken,
  foundationTokens,
  step = 1,
  label,
  compact,
  pathPattern,
  title,
}: TokenValueControlProps) {
  const [open, setOpen] = useState(false);
  const [num, unit] = splitDimension(value);

  // Marker semantics: the glyph states binding truth (◆ bound / ◇ not), the
  // modifier + text state provenance. A local override always reads as the
  // open-diamond override state regardless of where the base value came from.
  const markerState = overridden
    ? "override"
    : provenance === "morphology-profile"
      ? "profile"
      : provenance === "primitive-default"
        ? "primitive"
        : "authored";
  const markerTitle =
    markerState === "override"
      ? `${label} — literal override`
      : markerState === "profile"
        ? linked
          ? `${label} — token-linked via morphology profile`
          : `${label} — morphology profile default`
        : markerState === "primitive"
          ? `${label} — primitive default`
          : linked
            ? `${label} — token-linked`
            : label;

  function bump(delta: number) {
    if (Number.isNaN(num)) return;
    const next = num + delta;
    onChange(`${next}${unit}`);
  }

  return (
    <Popover open={open} onOpenChange={setOpen} placement="bottom">
      <Popover.Trigger asChild>
        <Button variant="ghost" size="small"
          type="button"
          className={
            "fsds-tvc__trigger" + (compact ? " fsds-tvc__trigger--compact" : "")
          }
          ariaLabel={`Edit ${label}`}
          title={markerTitle}
        >
          {kind === "color" && isHex(value) && (
            <span
              className="fsds-tvc__swatch"
              style={{ background: value }}
              aria-hidden
            />
          )}
          <span className="fsds-tvc__value">
            {value === ""
              ? "0"
              : compact && kind === "dimension"
                ? // On the dense diagram, show the bare number (strip the `px`
                  // unit) like the Figma — the full value is in the popover.
                  value.replace(/px$/i, "")
                : value}
          </span>
          <span
            className={
              "fsds-tvc__diamond" +
              (linked ? " fsds-tvc__diamond--linked" : "") +
              (markerState === "profile"
                ? " fsds-tvc__diamond--profile"
                : markerState === "primitive"
                  ? " fsds-tvc__diamond--primitive"
                  : "")
            }
            aria-hidden
          >
            {linked ? "◆" : "◇"}
          </span>
        </Button>
      </Popover.Trigger>

      <Popover.Content className="fsds-tvc__popover">
        <div className="fsds-tvc__editor">
          <div className="fsds-tvc__title">
            <h3 className="fsds-tvc__section-title">{title}</h3>
          </div>
          {kind === "dimension" ? (
            <div className="fsds-tvc__stepper">
              <Button variant="ghost" size="small"
                type="button"
                className="fsds-tvc__step"
                onClick={() => bump(-step)}
                ariaLabel={`Decrease ${label}`}
                disabled={Number.isNaN(num)}
              >
                −
              </Button>
              <Input
                className="fsds-tvc__input"
                type="text"
                value={value}
                onChange={onChange}
                ariaLabel={`${label} value`}
              />
              <Button variant="ghost" size="small"
                type="button"
                className="fsds-tvc__step"
                onClick={() => bump(step)}
                ariaLabel={`Increase ${label}`}
                disabled={Number.isNaN(num)}
              >
                +
              </Button>
            </div>
          ) : (
            <div className="fsds-tvc__color-row">
              <Input
                type="color"
                className="fsds-tvc__color-swatch"
                value={isHex(value) && value.length >= 7 ? value : "#000000"}
                onChange={onChange}
                ariaLabel={`${label} color`}
              />
              <Input
                className="fsds-tvc__input"
                type="text"
                value={value}
                onChange={onChange}
                ariaLabel={`${label} value`}
              />
            </div>
          )}
        </div>
        <div className="fsds-tvc__picker">
          <TokenPicker
            tokens={foundationTokens}
            valueKind={kind === "color" ? "color" : "dimension"}
            pathPattern={pathPattern}
            onPick={(pick) => {
              onBindToken(pick);
              setOpen(false);
            }}
            onClose={() => setOpen(false)}
          />
        </div>
      </Popover.Content>
    </Popover>
  );
}
