"use client";

import { FormInput } from "@/components/ui/Card";
import { formatAmountFa, normalizeDigits } from "@/lib/utils";
import { useEffect, useState } from "react";

type DraftNumberInputProps = {
  value: number;
  onCommit: (next: number) => void;
  /** Live preview while typing (before blur commit). */
  onDraftChange?: (next: number | null) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  /** Allow empty while focused; on blur empty reverts to previous value. */
  allowEmptyWhileEditing?: boolean;
  /** Format as fa-IR toman amount (thousand separators); still commits plain number. */
  currency?: boolean;
};

/** Controlled number field that stays editable after clear (no snap-to-0). */
export function DraftNumberInput({
  value,
  onCommit,
  onDraftChange,
  min = 0,
  max = 100,
  disabled = false,
  className,
  placeholder,
  allowEmptyWhileEditing = true,
  currency = false,
}: DraftNumberInputProps) {
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState(currency ? formatAmountFa(value) : String(value));

  useEffect(() => {
    if (!focused) {
      setText(currency ? formatAmountFa(value) : String(value));
    }
  }, [value, focused, currency]);

  function emitDraft(raw: string) {
    if (!onDraftChange) return;
    if (raw.trim() === "") {
      onDraftChange(null);
      return;
    }
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    onDraftChange(Math.min(max, Math.max(min, n)));
  }

  function formatCurrencyDigits(digits: string): string {
    if (digits === "") return "";
    const n = Number(digits);
    if (!Number.isFinite(n)) return "";
    return formatAmountFa(n);
  }

  return (
    <FormInput
      type="text"
      inputMode="numeric"
      disabled={disabled}
      className={className}
      placeholder={placeholder}
      value={focused ? text : currency ? formatAmountFa(value) : String(value)}
      onFocus={() => {
        setFocused(true);
        setText(currency ? formatAmountFa(value) : String(value));
      }}
      onChange={(e) => {
        if (currency) {
          const digits = normalizeDigits(e.target.value);
          if (!allowEmptyWhileEditing && digits === "") return;
          setText(formatCurrencyDigits(digits));
          emitDraft(digits);
          return;
        }
        const raw = e.target.value.replace(/[^\d]/g, "");
        if (!allowEmptyWhileEditing && raw === "") return;
        setText(raw);
        emitDraft(raw);
      }}
      onBlur={() => {
        setFocused(false);
        const raw = currency ? normalizeDigits(text) : text.replace(/[^\d]/g, "");
        if (raw.trim() === "") {
          setText(currency ? formatAmountFa(value) : String(value));
          onDraftChange?.(value);
          return;
        }
        const n = Number(raw);
        if (!Number.isFinite(n)) {
          setText(currency ? formatAmountFa(value) : String(value));
          onDraftChange?.(value);
          return;
        }
        const clamped = Math.min(max, Math.max(min, n));
        onCommit(clamped);
        setText(currency ? formatAmountFa(clamped) : String(clamped));
        onDraftChange?.(clamped);
      }}
    />
  );
}