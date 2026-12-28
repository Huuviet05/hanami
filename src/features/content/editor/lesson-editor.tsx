"use client";
import { useI18n } from "@/i18n/client";
import { diagnosticError } from "@/features/content/diagnostics";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ContentItem } from "../shared/types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, Eye, Save, ShieldCheck } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { SaveStatusBadge, type SaveStatusKind } from "@/features/sync/save-status";
import { parsePackage, type LessonFile } from "../schema";
import {
  buildPrePublishChecklist,
  type CmsAsset,
  type EditorSectionId,
} from "../cms-types";
import { AssetManager } from "../asset-manager";
import { GeneralSection } from "./general-section";
import { DialogueSection } from "./dialogue-section";
import { VocabSection } from "./vocab-section";
import { GrammarSection } from "./grammar-section";
import { QuizSection } from "./quiz-section";
import { ChecklistSection } from "./checklist-section";

const navItems: { id: EditorSectionId; label: string }[] = [
  { id: "general", label: "Thông tin chung" },
  { id: "dialogue", label: "Hội thoại" },
  { id: "vocabulary", label: "Từ vựng" },
  { id: "grammar", label: "Ngữ pháp" },
  { id: "quiz", label: "Câu hỏi kiểm tra" },
  { id: "assets", label: "Âm thanh & ảnh" },
  { id: "checklist", label: "Kiểm tra xuất bản" },
];

export function LessonEditor({
  mode,
  revisionId,
  initialLesson,
  initialEditVersion = 1,
  initialIssues = [],
  initialAssets,
}: {
  mode: "create" | "edit";
  revisionId?: string;
  initialLesson: LessonFile;
  initialEditVersion?: number;
  initialIssues?: string[];
  initialAssets: CmsAsset[];
}) {
  const tr = useI18n();
  const router = useRouter();
  const [lesson, setLesson] = useState<LessonFile>(initialLesson);
  const [editVersion, setEditVersion] = useState(initialEditVersion);
  const [serverIssues, setServerIssues] = useState<string[]>(initialIssues);
  const [assets, setAssets] = useState<CmsAsset[]>(initialAssets);
  const [section, setSection] = useState<EditorSectionId>("general");
  const [dirty, setDirty] = useState(false);
  const [saveState, setSaveState] = useState<SaveStatusKind>("saved");
  const [message, setMessage] = useState<string | [string, number | string]>("");
  const [picked, setPicked] = useState<ContentItem[]>([]);
  const savingRef = useRef(false);

  function addLinkedItems(items: ContentItem[]) {
    setPicked(prev => [...prev.filter(p => !items.some(i => i.id === p.id)), ...items]);
  }

  const audioAssets = useMemo(
    () => assets.filter((a) => a.bucket === "lesson-audio"),
    [assets],
  );
  const mediaAssets = useMemo(
    () => assets.filter((a) => a.bucket === "lesson-media"),
    [assets],
  );
  const checklist = useMemo(
    () => buildPrePublishChecklist(lesson, assets, serverIssues, !("error" in parsePackage(lesson))),
    [lesson, assets, serverIssues],
  );
  const issueCount = checklist.filter((i) => i.status === "error").length;

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  function handleChange(next: LessonFile) {
    setLesson(next);
    setDirty(true);
    setSaveState("unsaved");
    setMessage("");
  }

  function handleJump(targetSection: EditorSectionId, anchor?: string) {
    setSection(targetSection);
    if (anchor) {
      requestAnimationFrame(() => {
        document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }
  }

  async function handleSave() {
    if (savingRef.current) return;
    const pkg = parsePackage(lesson);
    if ("error" in pkg) {
      setSaveState("error");
      setMessage(pkg.error);
      return;
    }

    const pickedItems = picked.filter(item => {
      switch (item.item_type) {
        case "vocabulary": return lesson.vocabulary.some(v => v.sense_id === item.code);
        case "dialogue": return lesson.dialogue.some(d => d.id === item.code);
        case "grammar": return lesson.grammar.some(g => g.id === item.code);
        case "question": return lesson.quiz.questions.some(q => q.id === item.code);
        default: return false;
      }
    }).map(item => ({ item_id: item.id, version: item.version }));
    savingRef.current = true;
    setSaveState("saving");
    setMessage("");
    try {
      if (mode === "create") {
        const res = await fetch("/api/v1/admin/lessons", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...pkg.lessons[0], _picked_items: pickedItems }),
        });
        const data = (await res.json().catch(() => null)) as {
          id?: string;
          message_vi?: string;
        } | null;
        if (!res.ok || !data?.id) {
          setSaveState(res.status === 409 ? "conflict" : "error");
          setMessage(data?.message_vi ?? "Chưa tạo được bản nháp. Kiểm tra lại thông tin.");
          return;
        }
        setDirty(false);
        setSaveState("saved");
        router.push(`/quan-tri/hoc-lieu/${data.id}/sua?tao=1`);
        return;
      }

      const res = await fetch(`/api/v1/admin/lessons/${revisionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expected_edit_version: editVersion, body: pkg.lessons[0], picked_items: pickedItems }),
      });
      const data = (await res.json().catch(() => null)) as {
        conflict?: boolean;
        edit_version?: number;
        current_edit_version?: number;
        issues?: string[];
        message_vi?: string;
      } | null;
      if (res.status === 409 || data?.conflict) {
        setSaveState("conflict");
        setMessage(
          data?.message_vi ??
            ["Phiên khác đã cập nhật lên bản lưu #{0}. Hãy tải lại để không ghi đè.", data?.current_edit_version ?? "?"],
        );
        return;
      }
      if (!res.ok) {
        setSaveState("error");
        setMessage(data?.message_vi ?? "Chưa lưu được bản nháp. Kiểm tra dữ liệu và thử lại.");
        return;
      }
      setPicked([]);
      if (typeof data?.edit_version === "number") setEditVersion(data.edit_version);
      if (Array.isArray(data?.issues)) setServerIssues(data.issues);
      setDirty(false);
      setSaveState("saved");
      setMessage(["Đã lưu bản nháp (bản lưu #{0}).", data?.edit_version ?? editVersion + 1]);
    } catch {
      setSaveState("offline");
      setMessage("Mất kết nối khi lưu. Thay đổi vẫn được giữ trên màn hình để bạn thử lại.");
    } finally {
      savingRef.current = false;
    }
  }

  async function reloadLatest() {
    if (!revisionId) return;
    try {
      const res = await fetch(`/api/v1/admin/lessons/${revisionId}`, { cache: "no-store" });
      if (!res.ok) throw Error();
      const data = (await res.json()) as {
        body: LessonFile;
        edit_version: number;
        issues?: string[];
      };
      setLesson(data.body);
      setPicked([]);
      setEditVersion(data.edit_version);
      setServerIssues(data.issues ?? []);
      setDirty(false);
      setSaveState("saved");
      setMessage(["Đã tải lại phiên bản mới nhất (bản lưu #{0}).", data.edit_version]);
    } catch {
      setSaveState("error");
      setMessage("Chưa tải lại được phiên bản mới nhất.");
    }
  }

  return (
    <div className="grid gap-5">
      <div className="cms-editor-topbar surface">
        <div className="min-w-0 grid gap-1">
          <p className="kicker">
            {mode === "create"
              ? tr("Tạo bài nháp mới")
              : tr("{0} · Bản {1} · Lưu #{2}", lesson.id, lesson.revision, editVersion)}
          </p>
          <h1 className="truncate !text-2xl">{lesson.title_vi || tr("Bài học chưa đặt tên")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SaveStatusBadge
            status={dirty && saveState === "saved" ? "unsaved" : saveState}
            onRetry={saveState === "error" || saveState === "offline" ? () => void handleSave() : undefined}
            onReload={saveState === "conflict" && revisionId ? () => void reloadLatest() : undefined}
          />
          {mode === "edit" && revisionId && (
            <Link
              href={`/quan-tri/hoc-lieu/${revisionId}/xem-truoc`}
              className={buttonVariants({ variant: "outline", size: "small" })}
            >
              <Eye size={15} />
              {tr("Xem trước")}
            </Link>
          )}
          <Button type="button" disabled={saveState === "saving"} onClick={() => void handleSave()}>
            <Save size={16} />
            {mode === "create" ? tr("Tạo bản nháp") : tr("Lưu bản nháp")}
          </Button>
        </div>
      </div>

      {message && (
        <p
          role={saveState === "error" || saveState === "conflict" || saveState === "offline" ? "alert" : "status"}
          className={`flex items-start gap-2 rounded-xl p-3.5 text-sm font-medium ${
            saveState === "conflict" || saveState === "error" || saveState === "offline"
              ? "danger-zone text-accent"
              : "bg-sky text-ink-blue"
          }`}
        >
          {saveState === "saved" ? <ShieldCheck size={17} className="mt-0.5 shrink-0" /> : <AlertTriangle size={17} className="mt-0.5 shrink-0" />}
          <span>{Array.isArray(message) ? tr(...message) : diagnosticError(tr, message)}</span>
        </p>
      )}

      <div className="cms-editor-layout">
        <nav className="cms-editor-nav" aria-label={tr("Khu vực biên tập")}>
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={section === item.id ? "true" : undefined}
              onClick={() => setSection(item.id)}
            >
              <span>{tr(item.label)}</span>
              {item.id === "checklist" && issueCount > 0 && (
                <span className="status-badge !py-0.5 !text-xs" data-tone="wrong">
                  {issueCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="min-w-0 grid gap-5">
          {section === "general" && (
            <GeneralSection lesson={lesson} isExisting={mode === "edit"} onChange={handleChange} />
          )}
          {section === "dialogue" && (
            <DialogueSection
              lesson={lesson}
              audioAssets={audioAssets}
              onChange={handleChange}
              onLinkItems={addLinkedItems}
            />
          )}
          {section === "vocabulary" && (
            <VocabSection lesson={lesson} onChange={handleChange} onLinkItems={addLinkedItems} />
          )}
          {section === "grammar" && (
            <GrammarSection lesson={lesson} onChange={handleChange} onLinkItems={addLinkedItems} />
          )}
          {section === "quiz" && (
            <QuizSection
              lesson={lesson}
              audioAssets={audioAssets}
              mediaAssets={mediaAssets}
              onChange={handleChange}
              onLinkItems={addLinkedItems}
            />
          )}
          {section === "assets" && (
            <section className="surface grid gap-4 p-5 sm:p-6">
              <h2>{tr("Quản lý âm thanh và hình ảnh")}</h2>
              <AssetManager
                initialAssets={assets}
                onUploaded={(asset) =>
                  setAssets((prev) => [
                    asset,
                    ...prev.filter((a) => !(a.bucket === asset.bucket && a.name === asset.name)),
                  ])
                }
              />
            </section>
          )}
          {section === "checklist" && (
            <ChecklistSection items={checklist} serverIssues={serverIssues} onJump={handleJump} />
          )}
        </div>
      </div>
    </div>
  );
}
