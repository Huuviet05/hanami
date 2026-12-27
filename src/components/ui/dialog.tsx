"use client";

import { useI18n } from "@/i18n/client";
import { Dialog as Primitive } from "@base-ui/react/dialog";
import { ArrowLeft, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Button, buttonVariants } from "./button";

export function Dialog({
  open,
  title,
  children,
  onClose,
  onBack,
  description,
  size = "default",
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  onBack?: () => void;
  description?: string;
  size?: "default" | "wide";
}) {
  const tr = useI18n();
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(title);
  useEffect(() => {
    if (open && previous.current !== title && !document.documentElement.dataset.pointer) {
      heading.current?.focus();
    }
    previous.current = title;
  }, [open, title]);
  return (
    <Primitive.Root
      open={open}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Primitive.Portal>
        <Primitive.Backdrop className="backdrop fixed inset-0 z-40 bg-black/35" />
        <Primitive.Popup
          className={`popup fixed top-1/2 left-1/2 z-50 max-h-[88dvh] -translate-1/2 overflow-auto rounded-2xl border border-line bg-panel p-5 shadow-xl sm:p-6 ${
            size === "wide" ? "w-[min(58rem,94vw)]" : "w-[min(29rem,92vw)]"
          }`}
        >
          <div className="mb-4 flex items-center justify-between gap-2">
            {onBack && (
              <Button
                variant="ghost"
                size="icon"
                className="-ml-2"
                aria-label={tr("Trở về mục trước")}
                onClick={onBack}
              >
                <ArrowLeft />
              </Button>
            )}
            <Primitive.Title ref={heading} tabIndex={-1} className="flex-1 text-xl font-bold">
              {title}
            </Primitive.Title>
            <Primitive.Close
              aria-label={tr("Đóng")}
              className={buttonVariants({ variant: "ghost", size: "icon", className: "-mr-2" })}
            >
              <X />
            </Primitive.Close>
          </div>
          {description && (
            <Primitive.Description className="mb-4 text-sm text-muted">{description}</Primitive.Description>
          )}
          {children}
        </Primitive.Popup>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
