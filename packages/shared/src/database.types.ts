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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: Database["public"]["Enums"]["admin_audit_action"]
          actor_user_id: string
          created_at: string
          id: string
          metadata: Json
          target_id: string | null
          target_type: string
        }
        Insert: {
          action: Database["public"]["Enums"]["admin_audit_action"]
          actor_user_id: string
          created_at?: string
          id?: string
          metadata?: Json
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: Database["public"]["Enums"]["admin_audit_action"]
          actor_user_id?: string
          created_at?: string
          id?: string
          metadata?: Json
          target_id?: string | null
          target_type?: string
        }
        Relationships: []
      }
      admin_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          full_name: string
          id: string
          invited_by: string
          last_sent_at: string | null
          revoked_at: string | null
          role: Database["public"]["Enums"]["admin_role"]
          token_hash: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at: string
          full_name: string
          id?: string
          invited_by: string
          last_sent_at?: string | null
          revoked_at?: string | null
          role: Database["public"]["Enums"]["admin_role"]
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          full_name?: string
          id?: string
          invited_by?: string
          last_sent_at?: string | null
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["admin_role"]
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_invites_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "admin_members"
            referencedColumns: ["user_id"]
          },
        ]
      }
      admin_members: {
        Row: {
          created_at: string
          full_name: string
          invited_by: string | null
          last_active_at: string | null
          role: Database["public"]["Enums"]["admin_role"]
          status: Database["public"]["Enums"]["admin_status"]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          full_name: string
          invited_by?: string | null
          last_active_at?: string | null
          role: Database["public"]["Enums"]["admin_role"]
          status?: Database["public"]["Enums"]["admin_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          invited_by?: string | null
          last_active_at?: string | null
          role?: Database["public"]["Enums"]["admin_role"]
          status?: Database["public"]["Enums"]["admin_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_members_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "admin_members"
            referencedColumns: ["user_id"]
          },
        ]
      }
      app_activity_days: {
        Row: {
          activity_date: string
          app_version_code: number
          app_version_name: string
          first_seen_at: string
          last_seen_at: string
          user_id: string
        }
        Insert: {
          activity_date: string
          app_version_code: number
          app_version_name: string
          first_seen_at?: string
          last_seen_at?: string
          user_id: string
        }
        Update: {
          activity_date?: string
          app_version_code?: number
          app_version_name?: string
          first_seen_at?: string
          last_seen_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_activity_days_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      emergency_contacts: {
        Row: {
          created_at: string
          name: string
          phone_e164: string
          priority: number
          relationship: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          name: string
          phone_e164: string
          priority: number
          relationship: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          name?: string
          phone_e164?: string
          priority?: number
          relationship?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "emergency_contacts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          full_name: string
          id: string
          last_active_at: string | null
          last_app_version_code: number | null
          last_app_version_name: string | null
          terms_accepted_at: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          full_name: string
          id: string
          last_active_at?: string | null
          last_app_version_code?: number | null
          last_app_version_name?: string | null
          terms_accepted_at: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          id?: string
          last_active_at?: string | null
          last_app_version_code?: number | null
          last_app_version_name?: string | null
          terms_accepted_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      release_downloads: {
        Row: {
          created_at: string
          id: string
          release_id: string
          source: Database["public"]["Enums"]["download_source"]
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          release_id: string
          source: Database["public"]["Enums"]["download_source"]
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          release_id?: string
          source?: Database["public"]["Enums"]["download_source"]
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "release_downloads_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "release_downloads_release_id_fkey"
            columns: ["release_id"]
            isOneToOne: false
            referencedRelation: "releases_with_status"
            referencedColumns: ["id"]
          },
        ]
      }
      releases: {
        Row: {
          apk_file_name: string | null
          apk_object_key: string | null
          apk_sha256: string | null
          apk_size_bytes: number | null
          archived_at: string | null
          archived_by: string | null
          created_at: string
          created_by: string
          id: string
          is_mandatory: boolean
          published_at: string | null
          published_by: string | null
          release_notes: string
          state: Database["public"]["Enums"]["release_state"]
          updated_at: string
          version_code: number
          version_name: string
        }
        Insert: {
          apk_file_name?: string | null
          apk_object_key?: string | null
          apk_sha256?: string | null
          apk_size_bytes?: number | null
          archived_at?: string | null
          archived_by?: string | null
          created_at?: string
          created_by: string
          id?: string
          is_mandatory: boolean
          published_at?: string | null
          published_by?: string | null
          release_notes: string
          state?: Database["public"]["Enums"]["release_state"]
          updated_at?: string
          version_code: number
          version_name: string
        }
        Update: {
          apk_file_name?: string | null
          apk_object_key?: string | null
          apk_sha256?: string | null
          apk_size_bytes?: number | null
          archived_at?: string | null
          archived_by?: string | null
          created_at?: string
          created_by?: string
          id?: string
          is_mandatory?: boolean
          published_at?: string | null
          published_by?: string | null
          release_notes?: string
          state?: Database["public"]["Enums"]["release_state"]
          updated_at?: string
          version_code?: number
          version_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "releases_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "admin_members"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "releases_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "admin_members"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "releases_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "admin_members"
            referencedColumns: ["user_id"]
          },
        ]
      }
      saved_places: {
        Row: {
          address_text: string
          created_at: string
          icon: Database["public"]["Enums"]["saved_place_icon"]
          id: string
          label: string
          latitude: number
          longitude: number
          note: string | null
          sort_order: number
          updated_at: string
          user_id: string
        }
        Insert: {
          address_text: string
          created_at?: string
          icon?: Database["public"]["Enums"]["saved_place_icon"]
          id?: string
          label: string
          latitude: number
          longitude: number
          note?: string | null
          sort_order?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          address_text?: string
          created_at?: string
          icon?: Database["public"]["Enums"]["saved_place_icon"]
          id?: string
          label?: string
          latitude?: number
          longitude?: number
          note?: string | null
          sort_order?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_places_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_settings: {
        Row: {
          alert_detail: Database["public"]["Enums"]["alert_detail"]
          created_at: string
          duck_under_talkback: boolean
          spatial_tone: boolean
          updated_at: string
          user_id: string
        }
        Insert: {
          alert_detail?: Database["public"]["Enums"]["alert_detail"]
          created_at?: string
          duck_under_talkback?: boolean
          spatial_tone?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          alert_detail?: Database["public"]["Enums"]["alert_detail"]
          created_at?: string
          duck_under_talkback?: boolean
          spatial_tone?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      releases_with_status: {
        Row: {
          apk_file_name: string | null
          apk_object_key: string | null
          apk_sha256: string | null
          apk_size_bytes: number | null
          archived_at: string | null
          archived_by: string | null
          created_at: string | null
          created_by: string | null
          display_status: string | null
          id: string | null
          is_mandatory: boolean | null
          published_at: string | null
          published_by: string | null
          release_notes: string | null
          state: Database["public"]["Enums"]["release_state"] | null
          updated_at: string | null
          version_code: number | null
          version_name: string | null
        }
        Insert: {
          apk_file_name?: string | null
          apk_object_key?: string | null
          apk_sha256?: string | null
          apk_size_bytes?: number | null
          archived_at?: string | null
          archived_by?: string | null
          created_at?: string | null
          created_by?: string | null
          display_status?: never
          id?: string | null
          is_mandatory?: boolean | null
          published_at?: string | null
          published_by?: string | null
          release_notes?: string | null
          state?: Database["public"]["Enums"]["release_state"] | null
          updated_at?: string | null
          version_code?: number | null
          version_name?: string | null
        }
        Update: {
          apk_file_name?: string | null
          apk_object_key?: string | null
          apk_sha256?: string | null
          apk_size_bytes?: number | null
          archived_at?: string | null
          archived_by?: string | null
          created_at?: string | null
          created_by?: string | null
          display_status?: never
          id?: string | null
          is_mandatory?: boolean | null
          published_at?: string | null
          published_by?: string | null
          release_notes?: string | null
          state?: Database["public"]["Enums"]["release_state"] | null
          updated_at?: string | null
          version_code?: number | null
          version_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "releases_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "admin_members"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "releases_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "admin_members"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "releases_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "admin_members"
            referencedColumns: ["user_id"]
          },
        ]
      }
    }
    Functions: {
      admin_dashboard_metrics: { Args: never; Returns: Json }
      admin_export_app_users: {
        Args: never
        Returns: {
          email: string
          full_name: string
          joined_at: string
          last_active_at: string
          last_app_version_name: string
          user_id: string
        }[]
      }
      admin_list_app_users: {
        Args: { p_limit?: number; p_offset?: number; p_search?: string }
        Returns: {
          email: string
          full_name: string
          joined_at: string
          last_active_at: string
          last_app_version_name: string
          total_count: number
          user_id: string
        }[]
      }
      admin_list_releases: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: {
          apk_file_name: string
          apk_size_bytes: number
          archived_at: string
          display_status: string
          download_count: number
          id: string
          is_mandatory: boolean
          published_at: string
          release_notes: string
          state: Database["public"]["Enums"]["release_state"]
          total_count: number
          version_code: number
          version_name: string
        }[]
      }
      admin_list_team: { Args: never; Returns: Json }
      admin_me: { Args: never; Returns: Json }
      admin_member_update: {
        Args: {
          p_action: string
          p_new_role?: Database["public"]["Enums"]["admin_role"]
          p_target_user_id: string
        }
        Returns: {
          created_at: string
          full_name: string
          invited_by: string | null
          last_active_at: string | null
          role: Database["public"]["Enums"]["admin_role"]
          status: Database["public"]["Enums"]["admin_status"]
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "admin_members"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_release_create_draft: {
        Args: {
          p_apk_file_name: string
          p_is_mandatory: boolean
          p_release_notes: string
          p_version_code: number
          p_version_name: string
        }
        Returns: {
          apk_file_name: string | null
          apk_object_key: string | null
          apk_sha256: string | null
          apk_size_bytes: number | null
          archived_at: string | null
          archived_by: string | null
          created_at: string
          created_by: string
          id: string
          is_mandatory: boolean
          published_at: string | null
          published_by: string | null
          release_notes: string
          state: Database["public"]["Enums"]["release_state"]
          updated_at: string
          version_code: number
          version_name: string
        }
        SetofOptions: {
          from: "*"
          to: "releases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_release_discard_draft: {
        Args: { p_release_id: string }
        Returns: {
          apk_file_name: string | null
          apk_object_key: string | null
          apk_sha256: string | null
          apk_size_bytes: number | null
          archived_at: string | null
          archived_by: string | null
          created_at: string
          created_by: string
          id: string
          is_mandatory: boolean
          published_at: string | null
          published_by: string | null
          release_notes: string
          state: Database["public"]["Enums"]["release_state"]
          updated_at: string
          version_code: number
          version_name: string
        }
        SetofOptions: {
          from: "*"
          to: "releases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_release_publish: {
        Args: {
          p_apk_sha256: string
          p_apk_size_bytes: number
          p_release_id: string
        }
        Returns: {
          apk_file_name: string | null
          apk_object_key: string | null
          apk_sha256: string | null
          apk_size_bytes: number | null
          archived_at: string | null
          archived_by: string | null
          created_at: string
          created_by: string
          id: string
          is_mandatory: boolean
          published_at: string | null
          published_by: string | null
          release_notes: string
          state: Database["public"]["Enums"]["release_state"]
          updated_at: string
          version_code: number
          version_name: string
        }
        SetofOptions: {
          from: "*"
          to: "releases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_release_set_archived: {
        Args: { p_archived: boolean; p_release_id: string }
        Returns: {
          apk_file_name: string | null
          apk_object_key: string | null
          apk_sha256: string | null
          apk_size_bytes: number | null
          archived_at: string | null
          archived_by: string | null
          created_at: string
          created_by: string
          id: string
          is_mandatory: boolean
          published_at: string | null
          published_by: string | null
          release_notes: string
          state: Database["public"]["Enums"]["release_state"]
          updated_at: string
          version_code: number
          version_name: string
        }
        SetofOptions: {
          from: "*"
          to: "releases"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_touch: { Args: never; Returns: undefined }
      admin_version_distribution: {
        Args: never
        Returns: {
          percent_of_monthly_active: number
          user_count: number
          version_code: number
          version_name: string
        }[]
      }
      consume_api_quota: { Args: { p_kind: string }; Returns: undefined }
      ensure_app_profile: {
        Args: { p_terms_accepted: boolean }
        Returns: undefined
      }
      get_app_update_status: {
        Args: { installed_version_code: number }
        Returns: Json
      }
      get_latest_release_public: { Args: never; Returns: Json }
      record_app_activity: {
        Args: { p_version_code: number; p_version_name: string }
        Returns: undefined
      }
      set_emergency_contacts: { Args: { p_contacts: Json }; Returns: undefined }
    }
    Enums: {
      admin_audit_action:
        | "release.created"
        | "release.published"
        | "release.archived"
        | "release.restored"
        | "admin.invited"
        | "admin.invite_resent"
        | "admin.suspended"
        | "admin.restored"
        | "admin.role_changed"
        | "users.exported"
        | "release.discarded"
      admin_role: "admin" | "super_admin"
      admin_status: "active" | "suspended"
      alert_detail: "brief" | "normal" | "detailed"
      download_source: "website" | "in_app" | "admin_link"
      release_state: "draft" | "published" | "archived"
      saved_place_icon:
        | "house"
        | "briefcase"
        | "train-front"
        | "stethoscope"
        | "coffee"
        | "map-pin"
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
      admin_audit_action: [
        "release.created",
        "release.published",
        "release.archived",
        "release.restored",
        "admin.invited",
        "admin.invite_resent",
        "admin.suspended",
        "admin.restored",
        "admin.role_changed",
        "users.exported",
        "release.discarded",
      ],
      admin_role: ["admin", "super_admin"],
      admin_status: ["active", "suspended"],
      alert_detail: ["brief", "normal", "detailed"],
      download_source: ["website", "in_app", "admin_link"],
      release_state: ["draft", "published", "archived"],
      saved_place_icon: [
        "house",
        "briefcase",
        "train-front",
        "stethoscope",
        "coffee",
        "map-pin",
      ],
    },
  },
} as const
