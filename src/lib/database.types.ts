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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      app_admins: {
        Row: {
          user_id: string
        }
        ComputedFields: never
        Insert: {
          user_id: string
        }
        Update: {
          user_id?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_methods: {
        Row: {
          created_at: string
          id: string
          share_on_accept: boolean
          type: Database["public"]["Enums"]["contact_type"]
          user_id: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          share_on_accept?: boolean
          type: Database["public"]["Enums"]["contact_type"]
          user_id: string
          value: string
        }
        Update: {
          created_at?: string
          id?: string
          share_on_accept?: boolean
          type?: Database["public"]["Enums"]["contact_type"]
          user_id?: string
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_methods_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          created_at: string
          distance_km: number
          goal_score: number | null
          goal_time_s: number
          id: string
          moderation_hidden: boolean
          pace_s_per_mi: number | null
          race_date: string
          race_name: string
          status: Database["public"]["Enums"]["goal_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          distance_km: number
          goal_score?: never
          goal_time_s: number
          id?: string
          moderation_hidden?: boolean
          pace_s_per_mi?: never
          race_date: string
          race_name: string
          status?: Database["public"]["Enums"]["goal_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          distance_km?: number
          goal_score?: never
          goal_time_s?: number
          id?: string
          moderation_hidden?: boolean
          pace_s_per_mi?: never
          race_date?: string
          race_name?: string
          status?: Database["public"]["Enums"]["goal_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      invites: {
        Row: {
          created_at: string
          from_goal: string | null
          from_user: string
          id: string
          message: string | null
          responded_at: string | null
          status: Database["public"]["Enums"]["invite_status"]
          target_kind: Database["public"]["Enums"]["invite_target"]
          to_goal: string | null
          to_user: string
          visible_until: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_goal?: string | null
          from_user: string
          id?: string
          message?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["invite_status"]
          target_kind: Database["public"]["Enums"]["invite_target"]
          to_goal?: string | null
          to_user: string
          visible_until?: string
        }
        Update: {
          created_at?: string
          from_goal?: string | null
          from_user?: string
          id?: string
          message?: string | null
          responded_at?: string | null
          status?: Database["public"]["Enums"]["invite_status"]
          target_kind?: Database["public"]["Enums"]["invite_target"]
          to_goal?: string | null
          to_user?: string
          visible_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "invites_from_goal_fkey"
            columns: ["from_goal"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invites_from_user_fkey"
            columns: ["from_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invites_to_goal_fkey"
            columns: ["to_goal"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invites_to_user_fkey"
            columns: ["to_user"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_acceptances: {
        Row: {
          accepted_at: string
          user_id: string
          version: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          user_id: string
          version: string
        }
        Update: {
          accepted_at?: string
          user_id?: string
          version?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          accept_invites_from: Database["public"]["Enums"]["gender_option"][]
          alert_frequency: Database["public"]["Enums"]["alert_frequency"]
          birth_date: string
          break_until: string | null
          created_at: string
          current_score: number | null
          estimate_distance_km: number | null
          estimate_score: number | null
          estimate_type: Database["public"]["Enums"]["estimate_type"] | null
          estimate_value_s: number | null
          estimated_at: string | null
          first_name: string
          gender: Database["public"]["Enums"]["gender_option"]
          home_lat: number | null
          home_lng: number | null
          home_zip: string | null
          id: string
          invite_name_format: Database["public"]["Enums"]["name_format"]
          invites_paused: boolean
          last_initial: string | null
          last_reviewed_at: string | null
          moderation_hidden: boolean
          open_to_virtual: boolean
          radius_mi: number
          score_source: Database["public"]["Enums"]["score_source"] | null
          share_age_with_connections: boolean
          share_schedule_with_connections: boolean
          share_schedule_with_invites: boolean
          show_on_public_board: boolean
          status: Database["public"]["Enums"]["runner_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accept_invites_from?: Database["public"]["Enums"]["gender_option"][]
          alert_frequency?: Database["public"]["Enums"]["alert_frequency"]
          birth_date: string
          break_until?: string | null
          created_at?: string
          current_score?: number | null
          estimate_distance_km?: number | null
          estimate_score?: number | null
          estimate_type?: Database["public"]["Enums"]["estimate_type"] | null
          estimate_value_s?: number | null
          estimated_at?: string | null
          first_name: string
          gender: Database["public"]["Enums"]["gender_option"]
          home_lat?: number | null
          home_lng?: number | null
          home_zip?: string | null
          id: string
          invite_name_format?: Database["public"]["Enums"]["name_format"]
          invites_paused?: boolean
          last_initial?: string | null
          last_reviewed_at?: string | null
          moderation_hidden?: boolean
          open_to_virtual?: boolean
          radius_mi?: number
          score_source?: Database["public"]["Enums"]["score_source"] | null
          share_age_with_connections?: boolean
          share_schedule_with_connections?: boolean
          share_schedule_with_invites?: boolean
          show_on_public_board?: boolean
          status?: Database["public"]["Enums"]["runner_status"]
          updated_at?: string
        }
        Update: {
          accept_invites_from?: Database["public"]["Enums"]["gender_option"][]
          alert_frequency?: Database["public"]["Enums"]["alert_frequency"]
          birth_date?: string
          break_until?: string | null
          created_at?: string
          current_score?: number | null
          estimate_distance_km?: number | null
          estimate_score?: number | null
          estimate_type?: Database["public"]["Enums"]["estimate_type"] | null
          estimate_value_s?: number | null
          estimated_at?: string | null
          first_name?: string
          gender?: Database["public"]["Enums"]["gender_option"]
          home_lat?: number | null
          home_lng?: number | null
          home_zip?: string | null
          id?: string
          invite_name_format?: Database["public"]["Enums"]["name_format"]
          invites_paused?: boolean
          last_initial?: string | null
          last_reviewed_at?: string | null
          moderation_hidden?: boolean
          open_to_virtual?: boolean
          radius_mi?: number
          score_source?: Database["public"]["Enums"]["score_source"] | null
          share_age_with_connections?: boolean
          share_schedule_with_connections?: boolean
          share_schedule_with_invites?: boolean
          show_on_public_board?: boolean
          status?: Database["public"]["Enums"]["runner_status"]
          updated_at?: string
        }
        Relationships: []
      }
      race_results: {
        Row: {
          created_at: string
          distance_km: number
          finish_time_s: number
          id: string
          race_date: string
          race_name: string
          score: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          distance_km: number
          finish_time_s: number
          id?: string
          race_date: string
          race_name: string
          score?: never
          user_id: string
        }
        Update: {
          created_at?: string
          distance_km?: number
          finish_time_s?: number
          id?: string
          race_date?: string
          race_name?: string
          score?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "race_results_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          id: string
          reason: string
          reporter_id: string | null
          reviewed_at: string | null
          status: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason: string
          reporter_id?: string | null
          reviewed_at?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          target_id: string
          target_type: Database["public"]["Enums"]["report_target"]
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          reporter_id?: string | null
          reviewed_at?: string | null
          status?: Database["public"]["Enums"]["report_status"]
          target_id?: string
          target_type?: Database["public"]["Enums"]["report_target"]
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      training_schedules: {
        Row: {
          easy_pace_max_s: number | null
          easy_pace_min_s: number | null
          long_run_day: Database["public"]["Enums"]["weekday"] | null
          run_windows: Database["public"]["Enums"]["run_window"][]
          show_on_board: boolean
          updated_at: string
          user_id: string
          weekly_mileage_mi: number | null
          workout_days: Database["public"]["Enums"]["weekday"][]
        }
        ComputedFields: never
        Insert: {
          easy_pace_max_s?: number | null
          easy_pace_min_s?: number | null
          long_run_day?: Database["public"]["Enums"]["weekday"] | null
          run_windows?: Database["public"]["Enums"]["run_window"][]
          show_on_board?: boolean
          updated_at?: string
          user_id: string
          weekly_mileage_mi?: number | null
          workout_days?: Database["public"]["Enums"]["weekday"][]
        }
        Update: {
          easy_pace_max_s?: number | null
          easy_pace_min_s?: number | null
          long_run_day?: Database["public"]["Enums"]["weekday"] | null
          run_windows?: Database["public"]["Enums"]["run_window"][]
          show_on_board?: boolean
          updated_at?: string
          user_id?: string
          weekly_mileage_mi?: number | null
          workout_days?: Database["public"]["Enums"]["weekday"][]
        }
        Relationships: [
          {
            foreignKeyName: "training_schedules_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      zip_codes: {
        Row: {
          lat: number
          lng: number
          zip: string
        }
        ComputedFields: never
        Insert: {
          lat: number
          lng: number
          zip: string
        }
        Update: {
          lat?: number
          lng?: number
          zip?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      age_bracket: { Args: { p_birth: string }; Returns: string }
      block_runner: {
        Args: { p_goal?: string; p_invite?: string; p_runner?: string }
        Returns: undefined
      }
      board: {
        Args: {
          p_genders?: Database["public"]["Enums"]["gender_option"][]
          p_local_first?: boolean
          p_matches_only?: boolean
        }
        Returns: {
          distance_band: string
          distance_km: number
          easy_pace_overlap: boolean
          fitness_gap: number
          fitness_score: number
          gender: Database["public"]["Enums"]["gender_option"]
          goal_time_s: number
          is_local: boolean
          pace_s_per_mi: number
          race_date: string
          race_name: string
          same_race: boolean
          schedule: Json
          score_estimated: boolean
          target_goal_id: string
          target_runner_id: string
        }[]
      }
      can_invite: { Args: { target: string; viewer: string }; Returns: boolean }
      compute_current_score: {
        Args: { p_estimate: number; p_estimated_at: string; p_user: string }
        Returns: Record<string, unknown>
      }
      connections: {
        Args: Record<PropertyKey, never>
        Returns: {
          age_bracket: string
          connected_at: string
          connection_id: string
          contacts: Json
          display_name: string
          schedule: Json
        }[]
      }
      contacts_json: { Args: { p_user: string }; Returns: Json }
      display_name: {
        Args: {
          p_first: string
          p_format: Database["public"]["Enums"]["name_format"]
          p_last_initial: string
        }
        Returns: string
      }
      distance_band: { Args: { mi: number }; Returns: string }
      distance_label: { Args: { km: number }; Returns: string }
      distance_mi: {
        Args: { lat1: number; lat2: number; lng1: number; lng2: number }
        Returns: number
      }
      estimate_score: {
        Args: {
          distance_km: number
          kind: Database["public"]["Enums"]["estimate_type"]
          value_s: number
        }
        Returns: number
      }
      expire_stale_invites: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      file_report: {
        Args: {
          p_goal?: string
          p_invite?: string
          p_reason: string
          p_runner?: string
        }
        Returns: undefined
      }
      fitness_score: {
        Args: { distance_m: number; time_s: number }
        Returns: number
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_matchable: { Args: { p_user: string }; Returns: boolean }
      moderation_allowed: { Args: Record<PropertyKey, never>; Returns: boolean }
      public_board: {
        Args: Record<PropertyKey, never>
        Returns: {
          distance: string
          goal_time_s: number
          race_date: string
        }[]
      }
      received_invites: {
        Args: Record<PropertyKey, never>
        Returns: {
          age_bracket: string
          display_name: string
          fitness_score: number
          gender: Database["public"]["Enums"]["gender_option"]
          invite_id: string
          message: string
          schedule: Json
          score_estimated: boolean
          sent_at: string
          their_goal: Json
          your_goal: Json
        }[]
      }
      rescore_all_profiles: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      resolve_runner: {
        Args: { p_goal: string; p_invite: string; p_runner: string }
        Returns: string
      }
      respond_to_invite: {
        Args: { p_accept: boolean; p_invite: string }
        Returns: undefined
      }
      schedule_json: { Args: { p_user: string }; Returns: Json }
      send_invite: {
        Args: {
          p_from_goal?: string
          p_message?: string
          p_target_goal?: string
          p_target_runner?: string
        }
        Returns: string
      }
      sent_invites: {
        Args: Record<PropertyKey, never>
        Returns: {
          age_bracket: string
          contacts: Json
          display_name: string
          invite_id: string
          schedule: Json
          sent_at: string
          status: string
          target: Json
        }[]
      }
      threshold_score: { Args: { pace_s_per_mi: number }; Returns: number }
      typical_easy_pace: { Args: { score: number }; Returns: number }
      vo2_at_speed: { Args: { v: number }; Returns: number }
      within_reach: { Args: { a: string; b: string }; Returns: boolean }
    }
    Enums: {
      alert_frequency: "instant" | "weekly" | "off"
      contact_type:
        | "email"
        | "phone"
        | "whatsapp"
        | "strava"
        | "instagram"
        | "facebook"
        | "snapchat"
      estimate_type: "race_time" | "threshold_pace"
      gender_option: "female" | "male" | "non_binary" | "undisclosed"
      goal_status: "active" | "paused"
      invite_status: "pending" | "accepted" | "declined" | "expired"
      invite_target: "goal" | "runner"
      name_format: "first_last_initial" | "initials"
      report_status: "open" | "actioned" | "dismissed"
      report_target: "user" | "goal"
      run_window:
        | "early_morning"
        | "morning"
        | "afternoon"
        | "evening"
        | "late_evening"
      runner_status: "racing" | "just_training" | "on_break"
      score_source: "race_log" | "estimate" | "goal"
      weekday: "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun"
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
    Enums: {
      alert_frequency: ["instant", "weekly", "off"],
      contact_type: [
        "email",
        "phone",
        "whatsapp",
        "strava",
        "instagram",
        "facebook",
        "snapchat",
      ],
      estimate_type: ["race_time", "threshold_pace"],
      gender_option: ["female", "male", "non_binary", "undisclosed"],
      goal_status: ["active", "paused"],
      invite_status: ["pending", "accepted", "declined", "expired"],
      invite_target: ["goal", "runner"],
      name_format: ["first_last_initial", "initials"],
      report_status: ["open", "actioned", "dismissed"],
      report_target: ["user", "goal"],
      run_window: [
        "early_morning",
        "morning",
        "afternoon",
        "evening",
        "late_evening",
      ],
      runner_status: ["racing", "just_training", "on_break"],
      score_source: ["race_log", "estimate", "goal"],
      weekday: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"],
    },
  },
} as const

