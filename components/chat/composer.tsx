"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { AlertCircle, ArrowUp, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

export function Composer({
  disabled,
  disabledLabel,
  error,
  onSubmit,
  className,
}: {
  disabled: boolean;
  disabledLabel?: string;
  error: string | null;
  onSubmit: (prompt: string) => Promise<void>;
  className?: string;
}) {
  const [value, setValue] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    const prompt = value.trim();
    if (!prompt || submitting || disabled) return;

    setSubmitting(true);
    setValue("");
    try {
      await onSubmit(prompt);
    } finally {
      setSubmitting(false);
    }
  }

  function onFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submit();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submit();
    }
  }

  return (
    <div className={cn("shrink-0 border-t border-white/[0.06] p-3.5", className)}>
      {error ? (
        <p
          role="alert"
          className="mb-2 flex items-start gap-1.5 rounded-lg border border-red-400/15 bg-red-400/[0.05] px-2.5 py-2 text-[11.5px] leading-relaxed text-red-200/90"
        >
          <AlertCircle className="mt-px size-3 shrink-0" aria-hidden />
          {error}
        </p>
      ) : null}

      <form
        onSubmit={onFormSubmit}
        className={cn(
          "flex items-end gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-1.5 pl-3.5 transition-colors focus-within:border-white/[0.16]",
          disabled && "opacity-70"
        )}
      >
        <textarea
          aria-label="Ask ShopAgent"
          rows={1}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={onKeyDown}
          disabled={disabled || submitting}
          placeholder={
            disabled
              ? (disabledLabel ?? "The agent is working…")
              : "Describe what you want, including your budget…"
          }
          className="max-h-32 min-h-9 flex-1 resize-none bg-transparent py-1.5 text-[13.5px] leading-relaxed text-foreground outline-none placeholder:text-subtle disabled:cursor-not-allowed"
        />
        <Button
          type="submit"
          size="icon"
          disabled={disabled || submitting || !value.trim()}
          className="size-9 shrink-0 rounded-full"
          aria-label="Start run"
        >
          {submitting ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <ArrowUp className="size-4" aria-hidden />
          )}
        </Button>
      </form>

      <div className="mt-2 px-1">
        <p className="text-[11px] text-subtle">
          {disabled && disabledLabel
            ? disabledLabel
            : "Unmetered beta · 4-option research · top two added to your cart"}
        </p>
      </div>
    </div>
  );
}
