"use client";

import { useState, useTransition } from "react";
import { Menu } from "@base-ui/react/menu";
import { Check, Globe2 } from "lucide-react";
import { changeLanguage } from "./actions";
import { useI18n } from "./client";
import { languages, type Locale } from "./messages";

export function LanguageMenu() {
  const tr = useI18n();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const label = tr("Ngôn ngữ giao diện");

  function choose(next: Locale) {
    if (next === tr.locale || pending) return;
    setFailed(false);
    startTransition(async () => {
      try {
        await changeLanguage(next);
      } catch {
        setFailed(true);
      }
    });
  }

  return (
    <Menu.Root onOpenChange={(open, event) => { if (open && pending) event.cancel(); }}>
      <Menu.Trigger
        className="language-trigger press"
        aria-label={label + " · " + languages[tr.locale]}
        title={label}
        aria-busy={pending}
        aria-disabled={pending}
      >
        <Globe2 size={19} aria-hidden />
        <span>{tr.locale.toUpperCase()}</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner align="end" sideOffset={6} className="z-50">
          <Menu.Popup className="language-menu surface" aria-label={label}>
            <Menu.RadioGroup value={tr.locale} onValueChange={choose}>
              {Object.entries(languages).map(([code, name]) => (
                <Menu.RadioItem key={code} value={code} closeOnClick className="language-choice">
                  <span lang={code}>{name}</span>
                  <Menu.RadioItemIndicator><Check size={17} aria-hidden /></Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
      {failed && <p role="alert" className="absolute top-full bg-panel p-2 text-sm text-accent">
        {tr("Không đổi được ngôn ngữ. Hãy thử lại.")}
      </p>}
    </Menu.Root>
  );
}
