"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createStore, useStore } from "zustand";
import { z } from "zod";
import { featuredLesson, learner } from "@/features/dashboard/data";
import type { Result, Selection } from "@/features/lesson/model";

const attempt = z.object({
  correct: z.number(),
  total: z.number(),
  missed: z.array(z.string()),
  answers: z.record(z.string(), z.string()),
});
const schema = z.object({
  read: z.boolean(),
  opened: z.boolean(),
  saved: z.boolean(),
  step: z.int().min(0).max(3),
  furigana: z.boolean(),
  large: z.boolean(),
  goal: z.int().min(5).max(120),
  seen: z.boolean(),
  ratings: z.record(z.string(), z.int().min(1).max(4)),
  attempts: z.array(attempt),
  draft: z.record(z.string(), z.string()),
  question: z.int().min(0).max(4),
});
type Progress = z.infer<typeof schema>;
export type Panel =
  | "personal"
  | "settings"
  | "goal"
  | "search"
  | "updates"
  | "mistakes"
  | "saved"
  | "exam"
  | "help"
  | "stats"
  | null;
type Session = {
  data: Progress;
  ready: boolean;
  offline: boolean;
  due: number;
  panel: Panel;
  panelHistory: NonNullable<Panel>[];
  back: () => void;
  open: (panel: Panel) => void;
  update: (patch: Partial<Progress>) => void;
  record: (result: Result, answers: Selection) => void;
};
const initial: Progress = {
  read: true,
  opened: false,
  saved: false,
  step: 0,
  question: 0,
  furigana: true,
  large: false,
  goal: learner.goal,
  seen: false,
  ratings: {},
  attempts: [],
  draft: {},
};

function createSession(key: string, ids: string[], wordId: string) {
  const due = (p: Progress) =>
    ids.filter((id) => !p.ratings[id]).length + Number(p.saved && !p.ratings[wordId]);
  const store = createStore<Session>((set, get) => ({
    data: initial,
    ready: false,
    offline: false,
    due: due(initial),
    panel: null,
    panelHistory: [],
    open: (panel) =>
      set((state) => ({
        panel,
        panelHistory: panel && state.panel ? [...state.panelHistory, state.panel] : [],
      })),
    back: () =>
      set(({ panelHistory }) => ({
        panel: panelHistory.at(-1) ?? null,
        panelHistory: panelHistory.slice(0, -1),
      })),
    update: (patch) => {
      const data = { ...get().data, ...patch };
      let offline = false;
      try {
        localStorage.setItem(key, JSON.stringify(data));
      } catch {
        offline = true;
      }
      set({ data, offline, due: due(data) });
    },
    record: ({ correct, total, missed }, answers) => {
      const { data, update } = get();
      update({ draft: {}, question: 0, attempts: [...data.attempts, { correct, total, missed, answers }] });
    },
  }));
  function load() {
    try {
      const value = localStorage.getItem(key);
      const data = value ? schema.parse(JSON.parse(value)) : initial;
      store.setState({ data, due: due(data), ready: true, offline: false });
    } catch {
      store.setState({ ready: true, offline: true });
    }
  }
  return { store, load, key };
}

const Context = createContext<ReturnType<typeof createSession> | null>(null);

export function ProgressProvider({
  children,
  storageKey,
  ids,
  wordId,
}: {
  children: ReactNode;
  storageKey: string;
  ids: string[];
  wordId: string;
}) {
  const [session] = useState(() => createSession(storageKey, ids, wordId));
  useEffect(() => {
    session.load();
    const sync = (event: StorageEvent) => {
      if (event.key === session.key) session.load();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [session]);
  return <Context.Provider value={session}>{children}</Context.Provider>;
}

export function useSession() {
  const session = useContext(Context);
  if (!session) throw new Error("Thiếu hồ sơ học thử");
  return useStore(session.store);
}

export function completion(data: Progress, passMark: number) {
  const passed = data.attempts.some((a) => a.correct >= passMark);
  const count = Number(data.read) + Number(data.opened) + Number(passed);
  return { passed, count, complete: count === featuredLesson.requiredSteps };
}
