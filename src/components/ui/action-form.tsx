"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "./button";

export function ActionForm({
  action,
  children,
  className,
}: {
  action: (state: string, form: FormData) => Promise<string>;
  children: ReactNode;
  className?: string;
}) {
  const [error, onSubmit, busy] = useActionState(action, "");
  return (
    <form action={onSubmit} className={className} aria-busy={busy}>
      {children}
      {error && !busy && (
        <p role="alert" className="mt-3 text-sm font-medium text-accent">
          {error}
        </p>
      )}
    </form>
  );
}
export function Submit({
  children,
  skip = false,
  disabled = false,
}: {
  children: ReactNode;
  skip?: boolean;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={pending || disabled}
      variant={skip ? "ghost" : "default"}
      name={skip ? "skip" : undefined}
      value={skip ? "1" : undefined}
      formNoValidate={skip}
    >
      {pending && !skip ? "Đang xử lý…" : children}
    </Button>
  );
}
