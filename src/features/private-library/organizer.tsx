"use client";

import { serviceErrorKey } from "../../i18n/service-errors";
import { useI18n } from "@/i18n/client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Link2, Link2Off, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { manage } from "./manage";
import {
  trail,
  linkFor,
  sharedParent,
  rights,
  placement,
  canShare,
  type Catalog,
  type Target,
  type Operation,
} from "./catalog";
import type { Summary } from "./model";

const headings = {
  create: "Tạo thư mục",
  rename: "Đổi tên",
  move: "Di chuyển",
  remove: "Xóa thư mục trống",
  share: "Chia sẻ",
  permission: "Quyền phân phối",
};
export type Panel = { mode: keyof typeof headings; target: Target; dest?: string | null };
type Props = { data: Catalog; panel: Panel; sources: Summary[]; close: () => void; change: (p: Panel) => void };

export function Organizer({ data, panel, sources, close, change }: Props) {
  const tr = useI18n();
  const router = useRouter();
  const { target, mode } = panel;
  const { id, kind, title } = target;
  const file = sources.find((s) => s.id === id);
  const parent = file ? placement(data, id) : (data.folders.find((f) => f.id === id)?.parent_id ?? null);
  const [dest, setDest] = useState(panel.dest === undefined ? parent : panel.dest);
  const [name, setName] = useState(mode === "create" ? "" : title);
  const [permission, setPermission] = useState(file ? rights(data, file) : "personal");
  const [pending, setPending] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const direct = linkFor(data, id);
  const [token, setToken] = useState(direct?.token);
  const inherited = sharedParent(data, parent);
  const eligible = !file || canShare(data, file);
  const included =
    kind === "folder" ? sources.filter((s) => trail(data.folders, placement(data, s.id)).some((f) => f.id === id)) : [];
  const count = included.filter((s) => canShare(data, s)).length;
  const url = token ? location.origin + "/chia-se#" + token : "";
  const paths = data.folders
    .map((f) => ({ id: f.id, path: trail(data.folders, f.id) }))
    .filter((f) => kind !== "folder" || !f.path.some((a) => a.id === id));
  async function submit(op: Operation) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const result = await manage(op);
      router.refresh();
      if (result.token) setToken(result.token);
      else close();
    } catch (e) {
      setError(serviceErrorKey(e));
    } finally {
      setPending(false);
    }
  }
  const exit = () => {
    if (!pending) close();
  };
  return (
    <Dialog open title={headings[mode]} onClose={exit}>
      <div className="private-fields grid min-w-0 gap-4">
        {mode !== "create" && <p className="break-words font-semibold">{title}</p>}
        {mode === "share" ? (
          <>
            {inherited && eligible && (
              <p className="text-sm text-muted">
                {tr("Đã có thể xem qua thư mục “")}{inherited.title}{tr("”. Các liên kết riêng và thư mục hoạt động độc lập.")}
              </p>
            )}
            {!eligible && file ? (
              <>
                <p>{tr("Chỉ bạn được xem nguồn này. Để chia sẻ, hãy kiểm tra quyền với cả tệp gốc, lời Nhật và bản dịch.")}</p>
                <Button variant="outline" onClick={() => change({ target, mode: "permission" })}>
                  <ShieldCheck />
                  {tr("Xác nhận quyền phân phối")}
                </Button>
              </>
            ) : (
              <>
                {kind === "folder" && (
                  <p className="text-sm leading-6 text-muted">
                    {count}/{included.length} {tr("học liệu đủ quyền. Người nhận thấy tên các thư mục con và học liệu đủ quyền, kể cả những mục thêm sau này. Nguồn chỉ học cá nhân được ẩn.")}
                  </p>
                )}
                {token ? (
                  <>
                    <div className="space-y-1">
                      <p className="font-medium">{tr("Bất kỳ ai có liên kết · Chỉ xem")}</p>
                      <p className="text-sm text-muted">
                        {direct?.expires_at
                          ? (tr("Hết hạn") + " ") + new Date(direct.expires_at).toLocaleString(tr.locale)
                          : tr("Có hiệu lực đến khi thu hồi hoặc hết quyền.")}
                      </p>
                    </div>
                    <input aria-label={tr("Liên kết chia sẻ")} readOnly value={url} onFocus={(e) => e.target.select()} />
                    <Button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(url);
                          setNote("Đã sao chép liên kết.");
                        } catch {
                          setNote("Chọn liên kết phía trên để sao chép thủ công.");
                        }
                      }}
                    >
                      <Copy />
                      {tr("Sao chép liên kết")}
                    </Button>
                    {direct && (
                      <Button
                        variant="ghost"
                        disabled={pending}
                        onClick={() => void submit({ action: "revoke", id, kind, link: direct.id })}
                      >
                        <Link2Off />
                        {tr("Thu hồi liên kết")}
                      </Button>
                    )}
                    {note && <p role="status">{note}</p>}
                  </>
                ) : (
                  <form
                    className="grid gap-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const days = Number(new FormData(e.currentTarget).get("days"));
                      void submit({
                        action: "share",
                        kind,
                        id,
                        confirmed: true,
                        expires: days ? new Date(Date.now() + days * 86400000).toISOString() : null,
                      });
                    }}
                  >
                    <p>{tr("Bất kỳ ai có liên kết đều xem được mà không cần đăng nhập. Họ có thể chuyển tiếp liên kết.")}</p>
                    <label>
                      {tr("Thời hạn")}
                      <select name="days">
                        <option value="0">{tr("Đến khi thu hồi")}</option>
                        <option value="7">{tr("7 ngày")}</option>
                        <option value="30">{tr("30 ngày")}</option>
                      </select>
                    </label>
                    <label className="library-check">
                      <input type="checkbox" required />
                      {tr("Tôi có quyền chia sẻ nội dung này, gồm tệp và phụ đề. Người nhận sẽ thấy tên và thông tin nguồn.")}
                    </label>
                    <Button disabled={pending} type="submit">
                      <Link2 />
                      {tr("Tạo liên kết")}
                    </Button>
                  </form>
                )}
              </>
            )}
          </>
        ) : (
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (mode === "create") void submit({ action: mode, title: name, parent: panel.dest ?? null });
              if (mode === "rename") void submit({ action: mode, title: name, id, kind });
              if (mode === "move") void submit({ action: mode, id, kind, parent: dest });
              if (mode === "remove") void submit({ action: mode, kind: "folder", id });
              if (mode === "permission")
                void submit({
                  action: mode,
                  kind: "file",
                  id,
                  permission,
                  confirmed: true,
                  evidence: String(new FormData(e.currentTarget).get("evidence") ?? ""),
                });
            }}
          >
            {(mode === "rename" || mode === "create") && (
              <label>
                {tr("Tên")} {kind === "folder" ? tr("thư mục") : tr("học liệu")}
                <input
                  autoFocus
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && e.nativeEvent.isComposing) e.preventDefault();
                  }}
                />
              </label>
            )}
            {mode === "move" && (
              <>
                <label>
                  {tr("Thư mục đích")}
                  <select value={dest ?? ""} onChange={(e) => setDest(e.target.value || null)}>
                    <option value="">{tr("Học liệu của tôi")}</option>
                    {paths.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.path.map((a) => a.title).join(" / ")}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="text-sm leading-6 text-muted">
                  {tr("Liên kết riêng vẫn giữ nguyên. Quyền xem qua thư mục sẽ theo vị trí mới.")}
                </p>
              </>
            )}
            {(mode === "create" || mode === "move") && sharedParent(data, dest) && (
              <p className="text-accent">
                {tr("Thư mục đích có liên kết. Người nhận sẽ thấy tên thư mục con và học liệu đủ quyền.")}
              </p>
            )}
            {mode === "remove" && <p>{tr("Chỉ xóa được thư mục trống. Liên kết của thư mục này cũng sẽ bị thu hồi.")}</p>}
            {mode === "permission" && (
              <>
                <label>
                  {tr("Phạm vi sử dụng")}
                  <select value={permission} onChange={(e) => setPermission(e.target.value as typeof permission)}>
                    <option value="personal">{tr("Chỉ học cá nhân")}</option>
                    <option value="own">{tr("Tôi sở hữu nội dung và được chia sẻ")}</option>
                    <option value="licensed">{tr("Được cấp phép phân phối")}</option>
                  </select>
                </label>
                {permission === "licensed" && (
                  <label>
                    {tr("Căn cứ cấp phép")}
                    <input
                      name="evidence"
                      required
                      maxLength={240}
                      placeholder={tr("Tên giấy phép hoặc tài liệu xác nhận")}
                    />
                  </label>
                )}
                {permission === "personal" ? (
                  <p>{tr("Ẩn khỏi các thư mục chia sẻ và thu hồi liên kết riêng.")}</p>
                ) : (
                  <>
                    {inherited && (
                      <p className="text-accent">{tr("Mục này sẽ hiện ngay trong thư mục đã chia sẻ “")}{inherited.title}”.</p>
                    )}
                    <label className="library-check">
                      <input type="checkbox" required />
                      {tr("Tôi xác nhận quyền phân phối cả nội dung và phụ đề. Nếu chỉ được học riêng, tôi sẽ giữ chế độ cá nhân.")}
                    </label>
                  </>
                )}
              </>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" disabled={pending} onClick={exit}>
                {tr("Hủy")}
              </Button>
              <Button
                type="submit"
                disabled={
                  pending ||
                  (mode === "move" && dest === parent) ||
                  ((mode === "rename" || mode === "create") && !name.trim())
                }
              >
                {mode === "create"
                  ? tr("Tạo thư mục")
                  : mode === "remove"
                    ? tr("Xóa thư mục")
                    : mode === "move"
                      ? tr("Chuyển đến đây")
                      : tr("Lưu thay đổi")}
              </Button>
            </div>
          </form>
        )}
        {error && (
          <p className="text-accent" role="alert">
            {tr(error)}
          </p>
        )}
      </div>
    </Dialog>
  );
}
