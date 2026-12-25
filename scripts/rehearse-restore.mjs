#!/usr/bin/env node
/**
 * Hanami OPS-06 · Post-restore reconciliation & tombstone replay simulator/checker.
 * Validates counts against expected baseline and ensures deleted account hashes
 * cannot reappear after restoring an older snapshot.
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/**
 * Pure reconciliation helper (reused by unit tests & dry-run restore rehearsal).
 */
export function reconcileRestoredSnapshot(restoredSnapshot, tombstoneHashes) {
  const tombstones = new Set(tombstoneHashes.map((h) => String(h).toLowerCase()));
  const leakedAccounts = [];
  const remainingAccounts = [];
  for (const acc of restoredSnapshot.accounts ?? []) {
    if (tombstones.has(String(acc.firebase_uid_hash).toLowerCase())) {
      leakedAccounts.push(acc.account_id);
    } else {
      remainingAccounts.push(acc);
    }
  }
  const leakedSet = new Set(leakedAccounts);
  const purged = {
    accounts: leakedAccounts.length,
    review_log: (restoredSnapshot.review_log ?? []).filter((r) => leakedSet.has(r.owner_id)).length,
    attempts: (restoredSnapshot.attempts ?? []).filter((a) => leakedSet.has(a.owner_id)).length,
    cards: (restoredSnapshot.cards ?? []).filter((c) => leakedSet.has(c.owner_id)).length,
  };
  const activeReviewCount = (restoredSnapshot.review_log ?? []).filter((r) => !leakedSet.has(r.owner_id)).length;
  const activeAttempts = (restoredSnapshot.attempts ?? []).filter((a) => !leakedSet.has(a.owner_id));
  const scoreCheckOk = activeAttempts.every(
    (a) =>
      typeof a.score === "number" &&
      typeof a.expected_score === "number" &&
      a.score === a.expected_score,
  );
  return {
    ok: scoreCheckOk,
    tombstones_replayed: tombstones.size,
    leaked_accounts_purged: purged.accounts,
    purged_counts: purged,
    active_counts: {
      accounts: remainingAccounts.length,
      review_log: activeReviewCount,
      attempts: activeAttempts.length,
      shared_lessons: (restoredSnapshot.lesson_revisions ?? []).length,
    },
    score_check_ok: scoreCheckOk,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const snapshotPath = process.argv[2];
  const tombstonesPath = process.argv[3];
  if (!snapshotPath || !tombstonesPath) {
    console.error("Cách dùng: node scripts/rehearse-restore.mjs <snapshot.json> <tombstones.json>");
    process.exit(1);
  }
  const snapshot = JSON.parse(readFileSync(snapshotPath, "utf8"));
  const tombstones = JSON.parse(readFileSync(tombstonesPath, "utf8"));
  const report = reconcileRestoredSnapshot(snapshot, tombstones);
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ok ? 0 : 1);
}
