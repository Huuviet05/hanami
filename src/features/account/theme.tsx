"use client";
import { useI18n } from "@/i18n/client";
import { useTheme } from "next-themes";
import { flushSync } from "react-dom";
import { Sun, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ThemeSwitch() {
  const tr = useI18n();
  const { resolvedTheme, setTheme } = useTheme();
  function toggle(button: HTMLButtonElement) {
    const next = resolvedTheme === "dark" ? "light" : "dark";
    const root = document.documentElement;
    if (!document.startViewTransition || root.dataset.themeChange ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTheme(next);
      return;
    }
    const { left, top, width, height } = button.getBoundingClientRect();
    root.style.setProperty("--theme-origin", `${left + width / 2}px ${top + height / 2}px`);
    root.dataset.themeChange = "true";
    const change = document.startViewTransition(() => flushSync(() => setTheme(next)));
    change.finished.finally(() => {
      delete root.dataset.themeChange;
      root.style.removeProperty("--theme-origin");
    });
  }
  return (
    <Button
      variant="ghost"
      size="icon"
      className="theme-switch"
      aria-label={tr("Đổi chế độ sáng tối")}
      onClick={event => toggle(event.currentTarget)}
    >
      <Sun aria-hidden="true" />
      <Moon aria-hidden="true" />
    </Button>
  );
}
