"use client";
import { useI18n } from "@/i18n/client";
import { useState } from "react";
import type { Deck } from "./model";
import { deckPath } from "./tree";

export function useDestination(decks: Deck[], initialParent = "", exclude?: string) {
  const tr = useI18n();
  const nested = decks[0]?.parent_id !== undefined;
  const [to, setTo] = useState(nested ? "new" : "");
  const [name, setName] = useState("");
  const [parent, setParent] = useState(decks.some((d) => d.id === initialParent && d.is_inbox) ? "" : initialParent);
  const create = to === "new";
  const active = decks.filter((d) => !d.archived);
  const conflict =
    create &&
    decks.some((d) => (d.parent_id ?? "") === parent && d.name.trim().toLowerCase() === name.trim().toLowerCase());
  const path = deckPath(decks, create ? parent : to, tr("Chưa phân bộ"));
  const options = (skip?: string, parents = false) =>
    active
      .filter((d) => d.id !== skip && !(parents && d.is_inbox))
      .map((d) => (
        <option key={d.id} value={d.id}>
          {deckPath(decks, d.id, tr("Chưa phân bộ"))}
        </option>
      ));
  const fields = (
    <div className="account grid min-w-0 gap-3">
      <label>
        {tr("Bộ nhận thẻ")}
        <select value={to} onChange={(e) => setTo(e.target.value)}>
          {nested && <option value="new">{tr("Tạo bộ mới")}</option>}
          <option disabled value="">
            {tr("Chọn bộ nhận thẻ")}
          </option>
          <optgroup label={tr("Thêm vào bộ đã có")}>{options(exclude)}</optgroup>
        </select>
      </label>
      {create && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label>
            {tr("Tên bộ mới")}
            <input required value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            {tr("Bộ cha")}
            <select value={parent} onChange={(e) => setParent(e.target.value)}>
              <option value="">{tr("Bộ của tôi")}</option>
              {options(undefined, true)}
            </select>
          </label>
        </div>
      )}
      {to && (
        <p className="wrap-anywhere rounded-xl bg-soft p-3">
          {tr("Bộ của tôi")}{path && " / " + path}
          {create && " / " + (name.trim() || "…")}
        </p>
      )}
      {conflict && (
        <p className="text-accent" role="alert">
          {tr("Đã có bộ cùng tên tại đây. Hãy đổi tên hoặc chọn bộ đã có.")}
        </p>
      )}
    </div>
  );
  return {
    fields,
    setName,
    valid: create ? !!name.trim() && !conflict : !!to && active.some((d) => d.id === to && d.id !== exclude),
    payload: create ? { new_name: name.trim(), parent: parent || null } : { deck: to },
  };
}
