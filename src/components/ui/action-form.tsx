"use client";

import { useI18n } from "@/i18n/client";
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
  const tr = useI18n();
  const [error, onSubmit, busy] = useActionState(action, "");
  const origin = /^Hãy mở (https?:\/\/\S+?)\/(dang-nhap|cai-dat) /.exec(error);
  const feedback = !origin ? tr(error) : origin[2] === "dang-nhap"
    ? tr("Hãy mở {0}/dang-nhap để nhận liên kết trên cùng trình duyệt.", origin[1])
    : tr("Hãy mở {0}/cai-dat để gửi liên kết xác thực lại.", origin[1]);
  return (
    <form action={onSubmit} className={className} aria-busy={busy}>
      {children}
      {error && !busy && (
        <p role="alert" className="mt-3 text-sm font-medium text-accent">
          {feedback}
        </p>
      )}
    </form>
  );
}
export function Submit({
  children,
  skip = false,
  disabled = false,
  variant,
  size,
}: {
  children: ReactNode;
  skip?: boolean;
  disabled?: boolean;
  variant?: "default" | "outline" | "soft" | "ghost" | "ink";
  size?: "default" | "small" | "icon";
}) {
  const tr = useI18n();
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      disabled={pending || disabled}
      variant={variant ?? (skip ? "ghost" : "default")}
      size={size}
      name={skip ? "skip" : undefined}
      value={skip ? "1" : undefined}
      formNoValidate={skip}
    >
      {pending && !skip ? tr("Đang xử lý…") : children}
    </Button>
  );
}
