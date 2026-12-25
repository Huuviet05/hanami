import type {
  DuplicateMatch,
  ImportEntityType,
  ParsedTable,
  ValidatedImportRow,
  ValidationIssue,
} from "../../shared/types";

export type MappingPreset = {
  id: string;
  name: string;
  entity_type: ImportEntityType;
  mapping: Record<string, string>;
  defaults: Record<string, string>;
  updated_at: string;
};

export type ValidationSummaryDto = {
  total: number;
  valid: number;
  error: number;
  warning: number;
  duplicate_in_file: number;
  duplicate_in_db: number;
  skipped: number;
  will_create: number;
  will_update: number;
};

export type CommitResult = {
  replayed?: boolean;
  batch_id: string;
  batch_code: string;
  status: string;
  total_rows: number;
  created_count: number;
  updated_count: number;
  skipped_count: number;
  error_count: number;
  duration_ms: number;
};

export type WizardDuplicateDiff = {
  row: ValidatedImportRow;
  match: DuplicateMatch;
};

export type { ImportEntityType, ParsedTable, ValidatedImportRow, ValidationIssue };
