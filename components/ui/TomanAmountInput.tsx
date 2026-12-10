"use client";

import { FormInput } from "@/components/ui/Card";
import { formatAmountFa, normalizeDigits } from "@/lib/utils";
import { useEffect, useState } from "react";

type TomanAmountInputProps = {
  /** Raw digit string or number (no separators). */
  value: string | number;
  onChange: (digits: string) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  required?: boolean;
};

function digitsFromValue(value: string | number): string {
  return normalizeDigits(String(value ?? ""));
}

function formatDigitsDisplay(digits: string): string {
  if (digits === "") return "";
  const n = Number(digits);
  if (!Number.isFinite(n)) return "";
  return formatAmountFa(n);
}

function clampDigits(digits: string, min?: number, max?: number): string {
  if (digits === "") return "";
  let n = Number(digits);
  if (!Number.isFinite(n)) return "";
  n = Math.trunc(n);
  if (min != null) n = Math.max(min, n);
  if (max != null) n = Math.min(max, n);
  return String(n);
}

/** Toman amount field: fa-IR thousand separators while typing; parent gets clean digits. */
export function TomanAmountInput({
  value,
  onChange,
  min,
  max,
  disabled = false,
  className,
  placeholder,
  required,
}: TomanAmountInputProps) {
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState("");

  const propDigits = digitsFromValue(value);

  useEffect(() => {
    if (!focused) {
      setText(formatDigitsDisplay(propDigits));
    }
  }, [propDigits, focused]);

  return (
    <FormInput
      type="text"
      inputMode="numeric"
      disabled={disabled}
      className={className}
      placeholder={placeholder}
      required={required}
      value={focused ? text : formatDigitsDisplay(propDigits)}
      onFocus={() => {
        setFocused(true);
        setText(formatDigitsDisplay(propDigits));
      }}
      onChange={(e) => {
        const digits = normalizeDigits(e.target.value);
        setText(formatDigitsDisplay(digits));
        onChange(digits);
      }}
      onBlur={() => {
        setFocused(false);
        const clamped = clampDigits(normalizeDigits(text), min, max);
        onChange(clamped);
        setText(formatDigitsDisplay(clamped));
      }}
    />
  );
}