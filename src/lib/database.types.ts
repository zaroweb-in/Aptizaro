export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          display_name: string | null
          avatar_url: string | null
          avatar_source?: 'default' | 'custom' | 'google'
          current_streak: number
          longest_streak: number
          last_activity_date: string | null
          streak_timezone: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          display_name?: string | null
          avatar_url?: string | null
          avatar_source?: 'default' | 'custom' | 'google'
          current_streak?: number
          longest_streak?: number
          last_activity_date?: string | null
          streak_timezone?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          display_name?: string | null
          avatar_url?: string | null
          avatar_source?: 'default' | 'custom' | 'google'
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      game_attempts: {
        Row: {
          id: string
          user_id: string
          game_slug: string
          status: 'completed' | 'expired' | 'abandoned'
          started_at: string
          ended_at: string
          duration_seconds: number
          elapsed_seconds: number
          total_score: number
          correct_count: number
          incorrect_count: number
          skipped_count: number
          accuracy_percent: number
          levels_completed: number
          highest_level_reached: number
          ranked_eligible_reported: boolean
          verification_status: 'unverified' | 'verified' | 'rejected'
          leaderboard_eligible: boolean
          created_at: string
        }
        Insert: {
          id: string
          user_id: string
          game_slug: string
          status: 'completed' | 'expired' | 'abandoned'
          started_at: string
          ended_at?: string
          duration_seconds?: number
          elapsed_seconds: number
          total_score?: number
          correct_count?: number
          incorrect_count?: number
          skipped_count?: number
          accuracy_percent?: number
          levels_completed?: number
          highest_level_reached?: number
          ranked_eligible_reported?: boolean
          verification_status?: 'unverified'
          leaderboard_eligible?: false
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          game_slug?: string
          status?: 'completed' | 'expired' | 'abandoned'
          started_at?: string
          ended_at?: string
          duration_seconds?: number
          elapsed_seconds?: number
          total_score?: number
          correct_count?: number
          incorrect_count?: number
          skipped_count?: number
          accuracy_percent?: number
          levels_completed?: number
          highest_level_reached?: number
          ranked_eligible_reported?: boolean
          verification_status?: 'unverified' | 'verified' | 'rejected'
          leaderboard_eligible?: boolean
          created_at?: string
        }
        Relationships: []
      }
      attempt_answers: {
        Row: {
          id: number
          attempt_id: string
          round_index: number
          level_number: number
          puzzle_id: string
          difficulty_band: string
          outcome: 'correct' | 'incorrect' | 'skipped'
          selected_answer: Json | null
          correct_answer: Json | null
          question_snapshot: Json
          explanation: string
          points_awarded: number
          elapsed_seconds: number
          used_hint: boolean
          created_at: string
        }
        Insert: {
          id?: never
          attempt_id: string
          round_index: number
          level_number: number
          puzzle_id: string
          difficulty_band: string
          outcome: 'correct' | 'incorrect' | 'skipped'
          selected_answer?: Json | null
          correct_answer?: Json | null
          question_snapshot: Json
          explanation?: string
          points_awarded?: number
          elapsed_seconds: number
          used_hint?: boolean
          created_at?: string
        }
        Update: {
          id?: never
          attempt_id?: string
          round_index?: number
          level_number?: number
          puzzle_id?: string
          difficulty_band?: string
          outcome?: 'correct' | 'incorrect' | 'skipped'
          selected_answer?: Json | null
          correct_answer?: Json | null
          question_snapshot?: Json
          explanation?: string
          points_awarded?: number
          elapsed_seconds?: number
          used_hint?: boolean
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'attempt_answers_attempt_id_fkey'
            columns: ['attempt_id']
            isOneToOne: false
            referencedRelation: 'game_attempts'
            referencedColumns: ['id']
          },
        ]
      }
      user_game_stats: {
        Row: {
          id: string
          user_id: string
          game_id: string
          games_played: number
          last_completion_time_seconds: number | null
          last_played_at: string
          updated_at: string
          current_streak: number
          longest_streak: number
          last_activity_date: string | null
        }
        Insert: {
          id?: string
          user_id: string
          game_id: string
          games_played?: number
          last_completion_time_seconds?: number | null
          last_played_at?: string
          updated_at?: string
          current_streak?: number
          longest_streak?: number
          last_activity_date?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          game_id?: string
          games_played?: number
          last_completion_time_seconds?: number | null
          last_played_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_game_stat_tokens: {
        Row: {
          user_id: string
          game_id: string
          round_token: string
          created_at: string
        }
        Insert: {
          user_id: string
          game_id: string
          round_token: string
          created_at?: string
        }
        Update: {
          user_id?: string
          game_id?: string
          round_token?: string
          created_at?: string
        }
        Relationships: []
      }
      daily_leaderboard_entries: {
        Row: {
          user_id: string
          activity_date: string
          games_completed: number
          total_points: number
          last_completed_at: string
          updated_at: string
        }
        Insert: {
          user_id: string
          activity_date: string
          games_completed?: number
          total_points?: number
          last_completed_at?: string
          updated_at?: string
        }
        Update: {
          user_id?: string
          activity_date?: string
          games_completed?: number
          total_points?: number
          last_completed_at?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      record_completed_game_stat: {
        Args: {
          p_game_id: string
          p_round_token: string
          p_completion_time_seconds?: number | null
          p_points_earned?: number | null
        }
        Returns: {
          id: string
          user_id: string
          game_id: string
          games_played: number
          last_completion_time_seconds: number | null
          last_played_at: string
          updated_at: string
          current_streak: number
          longest_streak: number
          last_activity_date: string | null
          overall_current_streak: number
          overall_longest_streak: number
          overall_last_activity_date: string | null
          overall_streak_extended: boolean
          game_streak_extended: boolean
          streak_activity_date: string
        }[]
      }
      get_daily_leaderboard: {
        Args: {
          p_limit?: number
          p_offset?: number
        }
        Returns: {
          rank: number
          user_id: string
          display_name: string
          avatar_url: string | null
          games_completed: number
          total_points: number
          last_completed_at: string
          activity_date: string
          streak_timezone: string
          is_current_user: boolean
          today_accuracy_percent?: number | null
          total_players?: number
        }[]
      }
      get_my_daily_leaderboard_entry: {
        Args: Record<PropertyKey, never>
        Returns: {
          rank: number
          user_id: string
          display_name: string
          avatar_url: string | null
          games_completed: number
          total_points: number
          last_completed_at: string
          activity_date: string
          streak_timezone: string
          is_current_user: boolean
          today_accuracy_percent?: number | null
          total_players?: number
        }[]
      }
      get_daily_top_players: {
        Args: Record<PropertyKey, never>
        Returns: {
          period: string
          rank: number
          user_id: string
          display_name: string
          avatar_url: string | null
          games_completed: number
          total_points: number
          last_completed_at: string
          activity_date: string
          is_current_user: boolean
        }[]
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

export type Profile = Database['public']['Tables']['profiles']['Row']
export type ProfileUpdate = Database['public']['Tables']['profiles']['Update']
export type GameAttempt = Database['public']['Tables']['game_attempts']['Row']
export type AttemptAnswer = Database['public']['Tables']['attempt_answers']['Row']
export type UserGameStat = Database['public']['Tables']['user_game_stats']['Row']
export type RecordCompletedGameStatRow =
  Database['public']['Functions']['record_completed_game_stat']['Returns'][number]
export type DailyLeaderboardEntry =
  Database['public']['Functions']['get_daily_leaderboard']['Returns'][number]
export type DailyTopPlayerRpcRow =
  Database['public']['Functions']['get_daily_top_players']['Returns'][number]
