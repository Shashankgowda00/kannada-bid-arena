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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      active_sessions: {
        Row: {
          session_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          session_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          session_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      auction_reports: {
        Row: {
          completed_at: string
          completion_key: string
          created_by: string
          id: string
          notes: string
          report_data: Json
          summary: string
          tournament_name: string
          updated_at: string
        }
        Insert: {
          completed_at: string
          completion_key: string
          created_by: string
          id?: string
          notes?: string
          report_data?: Json
          summary?: string
          tournament_name: string
          updated_at?: string
        }
        Update: {
          completed_at?: string
          completion_key?: string
          created_by?: string
          id?: string
          notes?: string
          report_data?: Json
          summary?: string
          tournament_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      auction_results: {
        Row: {
          base_price: number
          created_at: string
          final_price: number | null
          id: string
          player_id: string
          result: string
          team_id: string | null
        }
        Insert: {
          base_price: number
          created_at?: string
          final_price?: number | null
          id?: string
          player_id: string
          result: string
          team_id?: string | null
        }
        Update: {
          base_price?: number
          created_at?: string
          final_price?: number | null
          id?: string
          player_id?: string
          result?: string
          team_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "auction_results_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_results_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      auction_state: {
        Row: {
          auction_round: number
          auto_extend: boolean
          bid_increment: number
          bidding_open: boolean
          current_bid: number | null
          current_bid_team_id: string | null
          current_player_id: string | null
          id: number
          last_event: string | null
          status: string
          timer_ends_at: string | null
          timer_seconds: number
          tournament_name: string
          updated_at: string
        }
        Insert: {
          auction_round?: number
          auto_extend?: boolean
          bid_increment?: number
          bidding_open?: boolean
          current_bid?: number | null
          current_bid_team_id?: string | null
          current_player_id?: string | null
          id?: number
          last_event?: string | null
          status?: string
          timer_ends_at?: string | null
          timer_seconds?: number
          tournament_name?: string
          updated_at?: string
        }
        Update: {
          auction_round?: number
          auto_extend?: boolean
          bid_increment?: number
          bidding_open?: boolean
          current_bid?: number | null
          current_bid_team_id?: string | null
          current_player_id?: string | null
          id?: number
          last_event?: string | null
          status?: string
          timer_ends_at?: string | null
          timer_seconds?: number
          tournament_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "auction_state_current_bid_team_id_fkey"
            columns: ["current_bid_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_state_current_player_id_fkey"
            columns: ["current_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          details: Json
          id: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          details?: Json
          id?: string
        }
        Relationships: []
      }
      bids: {
        Row: {
          amount: number
          created_at: string
          id: string
          player_id: string
          team_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          player_id: string
          team_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          player_id?: string
          team_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bids_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bids_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          id: string
          max_per_team: number | null
          name: string
        }
        Insert: {
          id?: string
          max_per_team?: number | null
          name: string
        }
        Update: {
          id?: string
          max_per_team?: number | null
          name?: string
        }
        Relationships: []
      }
      player_contacts: {
        Row: {
          phone: string | null
          player_id: string
          updated_at: string
        }
        Insert: {
          phone?: string | null
          player_id: string
          updated_at?: string
        }
        Update: {
          phone?: string | null
          player_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_contacts_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          auction_order: number
          base_price: number
          batting_style: string | null
          bowling_style: string | null
          category: string
          created_at: string
          id: string
          name: string
          phone: string | null
          photo_url: string | null
          player_code: string | null
          role: string | null
          sold_price: number | null
          sold_team_id: string | null
          stats: Json
          status: string
        }
        Insert: {
          auction_order?: number
          base_price?: number
          batting_style?: string | null
          bowling_style?: string | null
          category?: string
          created_at?: string
          id?: string
          name: string
          phone?: string | null
          photo_url?: string | null
          player_code?: string | null
          role?: string | null
          sold_price?: number | null
          sold_team_id?: string | null
          stats?: Json
          status?: string
        }
        Update: {
          auction_order?: number
          base_price?: number
          batting_style?: string | null
          bowling_style?: string | null
          category?: string
          created_at?: string
          id?: string
          name?: string
          phone?: string | null
          photo_url?: string | null
          player_code?: string | null
          role?: string | null
          sold_price?: number | null
          sold_team_id?: string | null
          stats?: Json
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "players_sold_team_id_fkey"
            columns: ["sold_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email: string | null
          id: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
        }
        Relationships: []
      }
      teams: {
        Row: {
          active: boolean
          approval_status: string
          bidding_enabled: boolean
          color: string
          created_at: string
          id: string
          initial_purse: number
          logo_url: string | null
          max_squad: number
          min_squad: number
          name: string
          owner_email: string | null
          owner_name: string | null
          owner_user_id: string | null
          remaining_purse: number
          short_name: string | null
        }
        Insert: {
          active?: boolean
          approval_status?: string
          bidding_enabled?: boolean
          color?: string
          created_at?: string
          id?: string
          initial_purse?: number
          logo_url?: string | null
          max_squad?: number
          min_squad?: number
          name: string
          owner_email?: string | null
          owner_name?: string | null
          owner_user_id?: string | null
          remaining_purse?: number
          short_name?: string | null
        }
        Update: {
          active?: boolean
          approval_status?: string
          bidding_enabled?: boolean
          color?: string
          created_at?: string
          id?: string
          initial_purse?: number
          logo_url?: string | null
          max_squad?: number
          min_squad?: number
          name?: string
          owner_email?: string | null
          owner_name?: string | null
          owner_user_id?: string | null
          remaining_purse?: number
          short_name?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "owner" | "viewer"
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
      app_role: ["admin", "owner", "viewer"],
    },
  },
} as const
