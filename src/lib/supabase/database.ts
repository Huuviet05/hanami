export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      attempts: {
        Row: {
          answers: Json | null
          bookmark_version: number
          completed: boolean
          config: NonNullable<Json>
          create_request_id: string | null
          id: string
          is_retry: boolean
          lesson_id: string | null
          mode: string
          opened_sense: string | null
          owner_id: string
          positions: NonNullable<Json>
          result: Json | null
          revision_id: string | null
          score: number | null
          seen_lines: string[]
          started_at: string
          step: number
          submit_payload_hash: string | null
          submit_request_id: string | null
          submitted_at: string | null
          submitted_local_day: string | null
          technical_error: boolean
          technical_error_code: string | null
        }
        ComputedFields: never
        Insert: {
          answers?: Json | null
          bookmark_version?: number
          completed?: boolean
          config?: NonNullable<Json>
          create_request_id?: string | null
          id?: string
          is_retry?: boolean
          lesson_id?: string | null
          mode?: string
          opened_sense?: string | null
          owner_id: string
          positions?: NonNullable<Json>
          result?: Json | null
          revision_id?: string | null
          score?: number | null
          seen_lines?: string[]
          started_at?: string
          step?: number
          submit_payload_hash?: string | null
          submit_request_id?: string | null
          submitted_at?: string | null
          submitted_local_day?: string | null
          technical_error?: boolean
          technical_error_code?: string | null
        }
        Update: {
          answers?: Json | null
          bookmark_version?: number
          completed?: boolean
          config?: NonNullable<Json>
          create_request_id?: string | null
          id?: string
          is_retry?: boolean
          lesson_id?: string | null
          mode?: string
          opened_sense?: string | null
          owner_id?: string
          positions?: NonNullable<Json>
          result?: Json | null
          revision_id?: string | null
          score?: number | null
          seen_lines?: string[]
          started_at?: string
          step?: number
          submit_payload_hash?: string | null
          submit_request_id?: string | null
          submitted_at?: string | null
          submitted_local_day?: string | null
          technical_error?: boolean
          technical_error_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attempts_revision_id_fkey"
            columns: ["revision_id"]
            isOneToOne: false
            referencedRelation: "lesson_revisions"
            referencedColumns: ["id"]
          },
        ]
      }
      audio_reports: {
        Row: {
          account_id: string
          attempt_id: string
          line_id: string
          reported_at: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string
          attempt_id: string
          line_id: string
          reported_at?: string
        }
        Update: {
          account_id?: string
          attempt_id?: string
          line_id?: string
          reported_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "audio_reports_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      cards: {
        Row: {
          back: string | null
          created_at: string
          direction: string | null
          due_at: string
          front: string | null
          id: string
          note_id: string | null
          owner_id: string
          schedule: Json | null
          state: string
          suspended: boolean
          version: number
        }
        ComputedFields: never
        Insert: {
          back?: string | null
          created_at?: string
          direction?: string | null
          due_at?: string
          front?: string | null
          id?: string
          note_id?: string | null
          owner_id?: string
          schedule?: Json | null
          state?: string
          suspended?: boolean
          version?: number
        }
        Update: {
          back?: string | null
          created_at?: string
          direction?: string | null
          due_at?: string
          front?: string | null
          id?: string
          note_id?: string | null
          owner_id?: string
          schedule?: Json | null
          state?: string
          suspended?: boolean
          version?: number
        }
        Relationships: []
      }
      lesson_revisions: {
        Row: {
          approved_by: string | null
          author_id: string | null
          body: NonNullable<Json>
          edit_version: number
          id: string
          lesson_id: string
          published_at: string | null
          revision: number
          submitted_at: string
          updated_at: string
          withdrawal_mode: string | null
          withdrawal_reason: string | null
          withdrawn_at: string | null
          withdrawn_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          author_id?: string | null
          body: NonNullable<Json>
          edit_version?: number
          id?: string
          lesson_id: string
          published_at?: string | null
          revision: number
          submitted_at?: string
          updated_at?: string
          withdrawal_mode?: string | null
          withdrawal_reason?: string | null
          withdrawn_at?: string | null
          withdrawn_by?: string | null
        }
        Update: {
          approved_by?: string | null
          author_id?: string | null
          body?: NonNullable<Json>
          edit_version?: number
          id?: string
          lesson_id?: string
          published_at?: string | null
          revision?: number
          submitted_at?: string
          updated_at?: string
          withdrawal_mode?: string | null
          withdrawal_reason?: string | null
          withdrawn_at?: string | null
          withdrawn_by?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          daily_minutes: number
          daily_new_limit: number
          font_scale: string
          furigana: boolean
          romaji: boolean
          target_level: string
          timezone: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          daily_minutes?: number
          daily_new_limit?: number
          font_scale?: string
          furigana?: boolean
          romaji?: boolean
          target_level?: string
          timezone?: string
          user_id?: string
        }
        Update: {
          daily_minutes?: number
          daily_new_limit?: number
          font_scale?: string
          furigana?: boolean
          romaji?: boolean
          target_level?: string
          timezone?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      quiz_journal: { Args: { payload: Json }; Returns: Json }
      quiz_assignment: { Args: { payload: Json }; Returns: Json }
      quiz_studio: { Args: { payload: Json }; Returns: Json }
      n3_planner: { Args: { payload: Json }; Returns: Json }
      n3_timed: { Args: { payload: Json }; Returns: Json }
      n3_coach: { Args: { payload: Json }; Returns: Json }
      n3_review: { Args: { payload: Json }; Returns: Json }
      n3_exam: { Args: { payload: Json }; Returns: Json }
      n3_progress: { Args: { payload: Json }; Returns: Json }
      quiz_wardrobe: { Args: { payload: Json }; Returns: Json }
      live_quiz: { Args: { payload: Json }; Returns: Json }
      archive_content_items: { Args: { payload: Json }; Returns: Json }
      backup_health: { Args: Record<PropertyKey, never>; Returns: Json }
      card_history: { Args: { payload: Json }; Returns: Json }
      card_resources: { Args: { payload: Json }; Returns: Json }
      subtitle_clip: { Args: { payload: Json }; Returns: Json }
      manage_library: { Args: { payload: Json }; Returns: Json }
      read_share: { Args: { payload: Json }; Returns: Json }
      library_action: { Args: { payload: Json }; Returns: Json }
      catalog: { Args: Record<PropertyKey, never>; Returns: Json }
      change_deck: { Args: { payload: Json }; Returns: Json }
      commit_content_import: { Args: { payload: Json }; Returns: Json }
      commit_lesson_import_batch: { Args: { payload: Json }; Returns: Json }
      content_audit_history: { Args: { lesson_code?: string }; Returns: Json }
      content_library_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      create_correction_draft: {
        Args: { reason: string; revision_id: string }
        Returns: Json
      }
      create_lesson_draft: { Args: { doc: Json }; Returns: Json }
      create_quiz_attempt: { Args: { payload: Json }; Returns: Json }
      current_account: { Args: Record<PropertyKey, never>; Returns: Json }
      deck_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      deck_library: { Args: Record<PropertyKey, never>; Returns: Json }
      detect_content_duplicates: { Args: { payload: Json }; Returns: Json }
      end_session: { Args: Record<PropertyKey, never>; Returns: undefined }
      execute_account_purge: {
        Args: { issuer: string; request_id: string }
        Returns: Json
      }
      finish_reading: { Args: { attempt_id: string }; Returns: undefined }
      get_content_item: { Args: { p_id: string }; Returns: Json }
      get_import_batch: { Args: { p_batch_id: string }; Returns: Json }
      get_word_set_cards: { Args: { payload: Json }; Returns: Json }
      grade_attempt: { Args: { payload: Json }; Returns: Json }
      heartbeat: { Args: { seconds: number }; Returns: undefined }
      import_lessons: { Args: { package: Json }; Returns: number }
      issue_session: {
        Args: { address: string; issuer: string; subject: string }
        Returns: string
      }
      link_assets_to_content: { Args: { payload: Json }; Returns: Json }
      list_cms_assets: { Args: Record<PropertyKey, never>; Returns: Json }
      list_cms_revisions: { Args: Record<PropertyKey, never>; Returns: Json }
      list_content_items: { Args: { filters?: Json }; Returns: Json }
      list_content_reports: { Args: { payload: Json }; Returns: Json }
      list_import_batches: { Args: { filters?: Json }; Returns: Json }
      list_mapping_presets: { Args: { p_entity_type: string }; Returns: Json }
      list_mistakes: { Args: { payload: Json }; Returns: Json }
      list_word_sets: { Args: { filters?: Json }; Returns: Json }
      log_ops_event: { Args: { payload: Json }; Returns: Json }
      manage_notes: { Args: { payload: Json }; Returns: Json }
      purge_trashed_cards: { Args: { payload: Json }; Returns: Json }
      mark_deletion_step: {
        Args: {
          err_code?: string
          issuer: string
          request_id: string
          step_name: string
        }
        Returns: Json
      }
      mark_word_set_progress: { Args: { payload: Json }; Returns: Json }
      sync_course_progress: { Args: { payload: Json }; Returns: Json }
      sync_grammar_progress: { Args: { payload: Json }; Returns: Json }
      match_unlinked_assets: { Args: { p_names?: string[] }; Returns: Json }
      member_role: { Args: Record<PropertyKey, never>; Returns: string }
      ops_health_summary: { Args: { hours?: number }; Returns: Json }
      practice_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      preview_undo_import_batch: { Args: { p_batch_id: string }; Returns: Json }
      publish_content_items: { Args: { payload: Json }; Returns: Json }
      publish_lesson: { Args: { draft_id: string }; Returns: undefined }
      publish_n3_practice: { Args: { batch: string }; Returns: number }
      question_bank_count: { Args: { payload: Json }; Returns: Json }
      read_attempt: { Args: { attempt_id: string }; Returns: Json }
      read_quiz_attempt: { Args: { attempt_id: string }; Returns: Json }
      reconcile_after_restore: { Args: { issuer: string }; Returns: Json }
      record_backup_run: { Args: { payload: Json }; Returns: Json }
      references_for_study: { Args: Record<PropertyKey, never>; Returns: Json }
      report_audio: {
        Args: { attempt_id: string; line_id: string }
        Returns: undefined
      }
      report_summary: { Args: Record<PropertyKey, never>; Returns: Json }
      request_account_deletion: { Args: { issuer: string }; Returns: Json }
      resolve_content_report: { Args: { payload: Json }; Returns: Json }
      retry_lesson: { Args: { code: string }; Returns: string }
      review_content_items: { Args: { payload: Json }; Returns: Json }
      review_issues: { Args: { draft_id: string }; Returns: string[] }
      review_queue: { Args: { payload: Json }; Returns: Json }
      review_step: { Args: { payload: Json }; Returns: Json }
      save_attempt_answer: { Args: { payload: Json }; Returns: Json }
      save_bookmark: {
        Args: {
          attempt_id: string
          expected: number
          position_no: number
          read_line: string | null
          sense: string | null
          step_no: number
        }
        Returns: number
      }
      save_mapping_preset: { Args: { payload: Json }; Returns: Json }
      save_note: { Args: { payload: Json }; Returns: Json }
      save_review_preset: { Args: { payload: Json }; Returns: Json }
      skill_analytics: { Args: { payload: Json }; Returns: Json }
      start_lesson: { Args: { code: string }; Returns: string }
      stop_content_import: { Args: { p_batch_id: string }; Returns: Json }
      submit_attempt: {
        Args: { attempt_id: string; responses: Json }
        Returns: undefined
      }
      submit_content_report: { Args: { payload: Json }; Returns: Json }
      suspend_card: { Args: { payload: Json }; Returns: Json }
      sync_lesson_content_links: {
        Args: { p_links: Json; p_revision_id: string }
        Returns: Json
      }
      today_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      today_seconds: { Args: Record<PropertyKey, never>; Returns: number }
      undo_import_batch: {
        Args: { p_batch_id: string; p_reason: string }
        Returns: Json
      }
      undo_review: { Args: { payload: Json }; Returns: Json }
      unpublish_content_items: { Args: { payload: Json }; Returns: Json }
      update_lesson_draft: {
        Args: { doc: Json; draft_id: string; expected_edit_version: number }
        Returns: Json
      }
      upsert_content_item: { Args: { payload: Json }; Returns: Json }
      withdraw_lesson_revision: { Args: { payload: Json }; Returns: Json }
      withdraw_question_revision: { Args: { payload: Json }; Returns: Json }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
