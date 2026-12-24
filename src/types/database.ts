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
      admin_audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          metadata_json: NonNullable<Json>
          summary: string
          target_id: string | null
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata_json?: NonNullable<Json>
          summary: string
          target_id?: string | null
          target_type: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          metadata_json?: NonNullable<Json>
          summary?: string
          target_id?: string | null
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_audit_logs_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      assignments: {
        Row: {
          config_json: NonNullable<Json>
          course_id: string
          created_at: string
          id: string
          instructions: string | null
          lesson_id: string | null
          max_score: number
          quiz_mode: Database["public"]["Enums"]["quiz_mode"]
          sort_order: number
          title: string
          type: Database["public"]["Enums"]["assignment_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config_json?: NonNullable<Json>
          course_id: string
          created_at?: string
          id?: string
          instructions?: string | null
          lesson_id?: string | null
          max_score?: number
          quiz_mode?: Database["public"]["Enums"]["quiz_mode"]
          sort_order?: number
          title: string
          type?: Database["public"]["Enums"]["assignment_type"]
          updated_at?: string
        }
        Update: {
          config_json?: NonNullable<Json>
          course_id?: string
          created_at?: string
          id?: string
          instructions?: string | null
          lesson_id?: string | null
          max_score?: number
          quiz_mode?: Database["public"]["Enums"]["quiz_mode"]
          sort_order?: number
          title?: string
          type?: Database["public"]["Enums"]["assignment_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      class_sessions: {
        Row: {
          attendance_json: NonNullable<Json>
          classroom_id: string
          created_at: string
          id: string
          linked_assignment_ids: string[]
          linked_lesson_ids: string[]
          session_date: string
          session_number: number | null
          summary: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendance_json?: NonNullable<Json>
          classroom_id: string
          created_at?: string
          id?: string
          linked_assignment_ids?: string[]
          linked_lesson_ids?: string[]
          session_date?: string
          session_number?: number | null
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          attendance_json?: NonNullable<Json>
          classroom_id?: string
          created_at?: string
          id?: string
          linked_assignment_ids?: string[]
          linked_lesson_ids?: string[]
          session_date?: string
          session_number?: number | null
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_sessions_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_assignment_deadlines: {
        Row: {
          assignment_id: string
          classroom_id: string
          due_at: string | null
          is_published: boolean
          show_answers_after_due: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          classroom_id: string
          due_at?: string | null
          is_published?: boolean
          show_answers_after_due?: boolean
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          classroom_id?: string
          due_at?: string | null
          is_published?: boolean
          show_answers_after_due?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_assignment_deadlines_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_assignment_deadlines_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_gamification: {
        Row: {
          classroom_id: string
          streak_freezes: number
          student_id: string
          total_xp: number
          updated_at: string
          weekly_xp: number
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          streak_freezes?: number
          student_id: string
          total_xp?: number
          updated_at?: string
          weekly_xp?: number
        }
        Update: {
          classroom_id?: string
          streak_freezes?: number
          student_id?: string
          total_xp?: number
          updated_at?: string
          weekly_xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "classroom_gamification_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_gamification_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_lesson_messages: {
        Row: {
          author_id: string
          author_role: string
          classroom_id: string
          content: string
          created_at: string
          id: string
          is_deleted: boolean
          is_pinned: boolean
          lesson_id: string
          mentioned_user_ids: string[]
          parent_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          author_role: string
          classroom_id: string
          content: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          is_pinned?: boolean
          lesson_id: string
          mentioned_user_ids?: string[]
          parent_id?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          author_role?: string
          classroom_id?: string
          content?: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          is_pinned?: boolean
          lesson_id?: string
          mentioned_user_ids?: string[]
          parent_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_lesson_messages_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_lesson_messages_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_lesson_messages_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_lesson_messages_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "classroom_lesson_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_module_rules: {
        Row: {
          classroom_id: string
          is_unlocked: boolean
          module_id: string
          unlock_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          is_unlocked?: boolean
          module_id: string
          unlock_at?: string | null
          updated_at?: string
        }
        Update: {
          classroom_id?: string
          is_unlocked?: boolean
          module_id?: string
          unlock_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classroom_module_rules_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_module_rules_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      classroom_student_profiles: {
        Row: {
          behavior_tags: string[]
          classroom_id: string
          created_at: string
          enrollment_id: string
          parent_name: string | null
          parent_phone: string | null
          private_notes: string | null
          student_alias: string | null
          student_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          behavior_tags?: string[]
          classroom_id: string
          created_at?: string
          enrollment_id: string
          parent_name?: string | null
          parent_phone?: string | null
          private_notes?: string | null
          student_alias?: string | null
          student_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          behavior_tags?: string[]
          classroom_id?: string
          created_at?: string
          enrollment_id?: string
          parent_name?: string | null
          parent_phone?: string | null
          private_notes?: string | null
          student_alias?: string | null
          student_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "classroom_student_profiles_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_student_profiles_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: true
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classroom_student_profiles_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      classrooms: {
        Row: {
          course_id: string
          created_at: string
          description: string | null
          end_date: string | null
          id: string
          invite_code: string
          is_active: boolean
          name: string
          require_approval: boolean
          start_date: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          invite_code: string
          is_active?: boolean
          name: string
          require_approval?: boolean
          start_date?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string | null
          end_date?: string | null
          id?: string
          invite_code?: string
          is_active?: boolean
          name?: string
          require_approval?: boolean
          start_date?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "classrooms_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classrooms_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          cover_image_url: string | null
          created_at: string
          description: string | null
          id: string
          is_archived: boolean
          level_tag: string | null
          settings_json: NonNullable<Json>
          subject_type: Database["public"]["Enums"]["subject_type"]
          title: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          cover_image_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          level_tag?: string | null
          settings_json?: NonNullable<Json>
          subject_type?: Database["public"]["Enums"]["subject_type"]
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          cover_image_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_archived?: boolean
          level_tag?: string | null
          settings_json?: NonNullable<Json>
          subject_type?: Database["public"]["Enums"]["subject_type"]
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "courses_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          approved_at: string | null
          classroom_id: string
          id: string
          joined_at: string
          status: Database["public"]["Enums"]["enrollment_status"]
          student_id: string
          teacher_note: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          classroom_id: string
          id?: string
          joined_at?: string
          status?: Database["public"]["Enums"]["enrollment_status"]
          student_id: string
          teacher_note?: string | null
        }
        Update: {
          approved_at?: string | null
          classroom_id?: string
          id?: string
          joined_at?: string
          status?: Database["public"]["Enums"]["enrollment_status"]
          student_id?: string
          teacher_note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      flashcard_decks: {
        Row: {
          created_at: string
          description: string | null
          id: string
          lesson_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          lesson_id: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          lesson_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "flashcard_decks_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      flashcard_progress: {
        Row: {
          ease_factor: number
          flashcard_id: string
          interval_days: number
          next_review_at: string | null
          srs_level: number
          status: Database["public"]["Enums"]["flashcard_status"]
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ease_factor?: number
          flashcard_id: string
          interval_days?: number
          next_review_at?: string | null
          srs_level?: number
          status?: Database["public"]["Enums"]["flashcard_status"]
          student_id: string
          updated_at?: string
        }
        Update: {
          ease_factor?: number
          flashcard_id?: string
          interval_days?: number
          next_review_at?: string | null
          srs_level?: number
          status?: Database["public"]["Enums"]["flashcard_status"]
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "flashcard_progress_flashcard_id_fkey"
            columns: ["flashcard_id"]
            isOneToOne: false
            referencedRelation: "flashcards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flashcard_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      flashcards: {
        Row: {
          audio_url: string | null
          back_meaning: string
          created_at: string
          deck_id: string
          example_sentence: string | null
          example_translation: string | null
          front_text: string
          han_viet: string | null
          id: string
          image_url: string | null
          reading_text: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          audio_url?: string | null
          back_meaning: string
          created_at?: string
          deck_id: string
          example_sentence?: string | null
          example_translation?: string | null
          front_text: string
          han_viet?: string | null
          id?: string
          image_url?: string | null
          reading_text?: string | null
          sort_order?: number
        }
        Update: {
          audio_url?: string | null
          back_meaning?: string
          created_at?: string
          deck_id?: string
          example_sentence?: string | null
          example_translation?: string | null
          front_text?: string
          han_viet?: string | null
          id?: string
          image_url?: string | null
          reading_text?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "flashcards_deck_id_fkey"
            columns: ["deck_id"]
            isOneToOne: false
            referencedRelation: "flashcard_decks"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_blocks: {
        Row: {
          content_json: NonNullable<Json>
          created_at: string
          id: string
          lesson_id: string
          sort_order: number
          title: string | null
          type: Database["public"]["Enums"]["lesson_block_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content_json?: NonNullable<Json>
          created_at?: string
          id?: string
          lesson_id: string
          sort_order?: number
          title?: string | null
          type: Database["public"]["Enums"]["lesson_block_type"]
          updated_at?: string
        }
        Update: {
          content_json?: NonNullable<Json>
          created_at?: string
          id?: string
          lesson_id?: string
          sort_order?: number
          title?: string | null
          type?: Database["public"]["Enums"]["lesson_block_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_blocks_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_notes: {
        Row: {
          classroom_id: string
          content: string
          id: string
          lesson_id: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          content?: string
          id?: string
          lesson_id: string
          student_id: string
          updated_at?: string
        }
        Update: {
          classroom_id?: string
          content?: string
          id?: string
          lesson_id?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_notes_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_notes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_notes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          classroom_id: string
          completed_at: string | null
          is_completed: boolean
          last_accessed_at: string
          lesson_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          completed_at?: string | null
          is_completed?: boolean
          last_accessed_at?: string
          lesson_id: string
          student_id: string
        }
        Update: {
          classroom_id?: string
          completed_at?: string | null
          is_completed?: boolean
          last_accessed_at?: string
          lesson_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_progress_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          created_at: string
          estimated_minutes: number | null
          id: string
          module_id: string
          skill_tag: string | null
          sort_order: number
          summary: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estimated_minutes?: number | null
          id?: string
          module_id: string
          skill_tag?: string | null
          sort_order?: number
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          estimated_minutes?: number | null
          id?: string
          module_id?: string
          skill_tag?: string | null
          sort_order?: number
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      modules: {
        Row: {
          course_id: string
          created_at: string
          description: string | null
          id: string
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          description?: string | null
          id?: string
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string | null
          id?: string
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      parent_access_links: {
        Row: {
          access_token: string
          classroom_id: string
          created_at: string
          expires_at: string | null
          id: string
          pin_hash: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          classroom_id: string
          created_at?: string
          expires_at?: string | null
          id?: string
          pin_hash: string
          student_id: string
        }
        Update: {
          access_token?: string
          classroom_id?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          pin_hash?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "parent_access_links_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parent_access_links_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          current_streak: number
          default_portal: string
          email: string
          full_name: string
          id: string
          is_platform_admin: boolean
          is_suspended: boolean
          last_study_date: string | null
          longest_streak: number
          selected_pet_id: string
          suspended_at: string | null
          suspended_reason: string | null
          system_role: string
          updated_at: string
          xp_total: number
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          current_streak?: number
          default_portal?: string
          email: string
          full_name?: string
          id: string
          is_platform_admin?: boolean
          is_suspended?: boolean
          last_study_date?: string | null
          longest_streak?: number
          selected_pet_id?: string
          suspended_at?: string | null
          suspended_reason?: string | null
          system_role?: string
          updated_at?: string
          xp_total?: number
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          current_streak?: number
          default_portal?: string
          email?: string
          full_name?: string
          id?: string
          is_platform_admin?: boolean
          is_suspended?: boolean
          last_study_date?: string | null
          longest_streak?: number
          selected_pet_id?: string
          suspended_at?: string | null
          suspended_reason?: string | null
          system_role?: string
          updated_at?: string
          xp_total?: number
        }
        Relationships: []
      }
      question_groups: {
        Row: {
          assignment_id: string
          audio_transcript: string | null
          audio_url: string | null
          created_at: string
          id: string
          image_url: string | null
          passage_text: string | null
          sort_order: number
          title: string | null
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          audio_transcript?: string | null
          audio_url?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          passage_text?: string | null
          sort_order?: number
          title?: string | null
        }
        Update: {
          assignment_id?: string
          audio_transcript?: string | null
          audio_url?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          passage_text?: string | null
          sort_order?: number
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "question_groups_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      questions: {
        Row: {
          ai_explanation_cache: Json | null
          assignment_id: string
          audio_url: string | null
          correct_answer_json: NonNullable<Json>
          created_at: string
          explanation: string | null
          group_id: string | null
          id: string
          image_url: string | null
          knowledge_tags: string[]
          options_json: NonNullable<Json>
          points: number
          prompt: string
          sort_order: number
          type: Database["public"]["Enums"]["question_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_explanation_cache?: Json | null
          assignment_id: string
          audio_url?: string | null
          correct_answer_json?: NonNullable<Json>
          created_at?: string
          explanation?: string | null
          group_id?: string | null
          id?: string
          image_url?: string | null
          knowledge_tags?: string[]
          options_json?: NonNullable<Json>
          points?: number
          prompt: string
          sort_order?: number
          type?: Database["public"]["Enums"]["question_type"]
          updated_at?: string
        }
        Update: {
          ai_explanation_cache?: Json | null
          assignment_id?: string
          audio_url?: string | null
          correct_answer_json?: NonNullable<Json>
          created_at?: string
          explanation?: string | null
          group_id?: string | null
          id?: string
          image_url?: string | null
          knowledge_tags?: string[]
          options_json?: NonNullable<Json>
          points?: number
          prompt?: string
          sort_order?: number
          type?: Database["public"]["Enums"]["question_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "questions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questions_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "question_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      student_bookmarks: {
        Row: {
          classroom_id: string
          created_at: string
          id: string
          is_resolved: boolean
          note_for_teacher: string | null
          question_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          created_at?: string
          id?: string
          is_resolved?: boolean
          note_for_teacher?: string | null
          question_id: string
          student_id: string
        }
        Update: {
          classroom_id?: string
          created_at?: string
          id?: string
          is_resolved?: boolean
          note_for_teacher?: string | null
          question_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_bookmarks_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_bookmarks_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_bookmarks_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_mistakes: {
        Row: {
          classroom_id: string
          consecutive_correct: number
          id: string
          is_mastered: boolean
          last_reviewed_at: string | null
          last_wrong_at: string
          question_id: string
          student_id: string
          wrong_count: number
        }
        ComputedFields: never
        Insert: {
          classroom_id: string
          consecutive_correct?: number
          id?: string
          is_mastered?: boolean
          last_reviewed_at?: string | null
          last_wrong_at?: string
          question_id: string
          student_id: string
          wrong_count?: number
        }
        Update: {
          classroom_id?: string
          consecutive_correct?: number
          id?: string
          is_mastered?: boolean
          last_reviewed_at?: string | null
          last_wrong_at?: string
          question_id?: string
          student_id?: string
          wrong_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "student_mistakes_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_mistakes_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_mistakes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_progress_reports: {
        Row: {
          attendance_summary: string | null
          author_id: string | null
          classroom_id: string
          created_at: string
          enrollment_id: string | null
          id: string
          improvements: string | null
          overall_rating: number
          parent_message: string | null
          period_label: string
          report_date: string
          sent_at: string | null
          sent_via: string | null
          skill_ratings_json: NonNullable<Json>
          status: string
          strengths: string | null
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attendance_summary?: string | null
          author_id?: string | null
          classroom_id: string
          created_at?: string
          enrollment_id?: string | null
          id?: string
          improvements?: string | null
          overall_rating?: number
          parent_message?: string | null
          period_label: string
          report_date?: string
          sent_at?: string | null
          sent_via?: string | null
          skill_ratings_json?: NonNullable<Json>
          status?: string
          strengths?: string | null
          student_id: string
          updated_at?: string
        }
        Update: {
          attendance_summary?: string | null
          author_id?: string | null
          classroom_id?: string
          created_at?: string
          enrollment_id?: string | null
          id?: string
          improvements?: string | null
          overall_rating?: number
          parent_message?: string | null
          period_label?: string
          report_date?: string
          sent_at?: string | null
          sent_via?: string | null
          skill_ratings_json?: NonNullable<Json>
          status?: string
          strengths?: string | null
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_progress_reports_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_progress_reports_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_progress_reports_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      student_xp_events: {
        Row: {
          created_at: string
          dedupe_key: string | null
          id: string
          metadata_json: NonNullable<Json>
          score: number
          source: string
          user_id: string
          xp_delta: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dedupe_key?: string | null
          id?: string
          metadata_json?: NonNullable<Json>
          score?: number
          source: string
          user_id: string
          xp_delta: number
        }
        Update: {
          created_at?: string
          dedupe_key?: string | null
          id?: string
          metadata_json?: NonNullable<Json>
          score?: number
          source?: string
          user_id?: string
          xp_delta?: number
        }
        Relationships: [
          {
            foreignKeyName: "student_xp_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      study_audio_presets: {
        Row: {
          created_at: string
          created_by: string | null
          embed_url: string
          id: string
          is_active: boolean
          mood_tag: string
          provider: string
          sort_order: number
          source_url: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          embed_url: string
          id?: string
          is_active?: boolean
          mood_tag?: string
          provider: string
          sort_order?: number
          source_url: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          embed_url?: string
          id?: string
          is_active?: boolean
          mood_tag?: string
          provider?: string
          sort_order?: number
          source_url?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_audio_presets_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      submissions: {
        Row: {
          answers_json: NonNullable<Json>
          assignment_id: string
          attempt_number: number
          classroom_id: string
          graded_at: string | null
          graded_by: string | null
          graded_details_json: NonNullable<Json>
          id: string
          manual_payload_json: NonNullable<Json>
          max_score: number | null
          media_expires_at: string | null
          score: number | null
          started_at: string
          status: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at: string | null
          teacher_feedback_audio_url: string | null
          teacher_feedback_text: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answers_json?: NonNullable<Json>
          assignment_id: string
          attempt_number?: number
          classroom_id: string
          graded_at?: string | null
          graded_by?: string | null
          graded_details_json?: NonNullable<Json>
          id?: string
          manual_payload_json?: NonNullable<Json>
          max_score?: number | null
          media_expires_at?: string | null
          score?: number | null
          started_at?: string
          status?: Database["public"]["Enums"]["submission_status"]
          student_id: string
          submitted_at?: string | null
          teacher_feedback_audio_url?: string | null
          teacher_feedback_text?: string | null
          updated_at?: string
        }
        Update: {
          answers_json?: NonNullable<Json>
          assignment_id?: string
          attempt_number?: number
          classroom_id?: string
          graded_at?: string | null
          graded_by?: string | null
          graded_details_json?: NonNullable<Json>
          id?: string
          manual_payload_json?: NonNullable<Json>
          max_score?: number | null
          media_expires_at?: string | null
          score?: number | null
          started_at?: string
          status?: Database["public"]["Enums"]["submission_status"]
          student_id?: string
          submitted_at?: string | null
          teacher_feedback_audio_url?: string | null
          teacher_feedback_text?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_graded_by_fkey"
            columns: ["graded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_invite_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          is_active: boolean
          max_uses: number
          note: string | null
          updated_at: string
          used_count: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number
          note?: string | null
          updated_at?: string
          used_count?: number
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number
          note?: string | null
          updated_at?: string
          used_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "teacher_invite_codes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_requests: {
        Row: {
          admin_note: string | null
          bio: string | null
          created_at: string
          created_workspace_id: string | null
          default_subject: Database["public"]["Enums"]["subject_type"]
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
          workspace_name: string
          workspace_slug: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          bio?: string | null
          created_at?: string
          created_workspace_id?: string | null
          default_subject?: Database["public"]["Enums"]["subject_type"]
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id: string
          workspace_name: string
          workspace_slug: string
        }
        Update: {
          admin_note?: string | null
          bio?: string | null
          created_at?: string
          created_workspace_id?: string | null
          default_subject?: Database["public"]["Enums"]["subject_type"]
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          workspace_name?: string
          workspace_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_requests_created_workspace_id_fkey"
            columns: ["created_workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tuition_invoices: {
        Row: {
          amount_vnd: number
          classroom_id: string
          created_at: string
          due_date: string | null
          id: string
          paid_at: string | null
          status: string
          student_id: string
          title: string
          transfer_code: string
          webhook_payload_json: Json | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount_vnd: number
          classroom_id: string
          created_at?: string
          due_date?: string | null
          id?: string
          paid_at?: string | null
          status?: string
          student_id: string
          title: string
          transfer_code: string
          webhook_payload_json?: Json | null
          workspace_id: string
        }
        Update: {
          amount_vnd?: number
          classroom_id?: string
          created_at?: string
          due_date?: string | null
          id?: string
          paid_at?: string | null
          status?: string
          student_id?: string
          title?: string
          transfer_code?: string
          webhook_payload_json?: Json | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tuition_invoices_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tuition_invoices_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tuition_invoices_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["workspace_role"]
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role?: Database["public"]["Enums"]["workspace_role"]
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["workspace_role"]
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          bio: string | null
          branding_config_json: NonNullable<Json>
          created_at: string
          default_subject: Database["public"]["Enums"]["subject_type"]
          id: string
          name: string
          owner_id: string
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          branding_config_json?: NonNullable<Json>
          created_at?: string
          default_subject?: Database["public"]["Enums"]["subject_type"]
          id?: string
          name: string
          owner_id: string
          slug: string
          updated_at?: string
        }
        Update: {
          bio?: string | null
          branding_config_json?: NonNullable<Json>
          created_at?: string
          default_subject?: Database["public"]["Enums"]["subject_type"]
          id?: string
          name?: string
          owner_id?: string
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspaces_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_create_classroom: {
        Args: {
          p_course_id: string
          p_invite_code: string
          p_is_active?: boolean
          p_name: string
          p_require_approval?: boolean
        }
        Returns: string
      }
      admin_create_course: {
        Args: {
          p_description?: string | null
          p_level_tag?: string | null
          p_subject_type?: Database["public"]["Enums"]["subject_type"]
          p_title: string
          p_workspace_id: string
        }
        Returns: string
      }
      admin_create_workspace: {
        Args: {
          p_bio?: string | null
          p_default_subject?: Database["public"]["Enums"]["subject_type"]
          p_name: string
          p_owner_id: string
          p_slug: string
        }
        Returns: string
      }
      admin_delete_classroom: {
        Args: { p_classroom_id: string }
        Returns: boolean
      }
      admin_delete_course: {
        Args: { p_course_id: string }
        Returns: boolean
      }
      admin_delete_user_profile: {
        Args: { p_target_user_id: string }
        Returns: boolean
      }
      admin_delete_workspace: {
        Args: { p_workspace_id: string }
        Returns: boolean
      }
      admin_remove_workspace_member: {
        Args: { p_user_id: string; p_workspace_id: string }
        Returns: boolean
      }
      admin_set_classroom_active: {
        Args: { p_classroom_id: string; p_is_active: boolean }
        Returns: boolean
      }
      admin_set_user_role: {
        Args: { p_is_admin: boolean; p_target_user_id: string }
        Returns: boolean
      }
      admin_set_user_suspended: {
        Args: {
          p_is_suspended: boolean
          p_reason?: string | null
          p_target_user_id: string
        }
        Returns: boolean
      }
      admin_update_classroom: {
        Args: {
          p_classroom_id: string
          p_invite_code: string
          p_is_active: boolean
          p_name: string
          p_require_approval: boolean
        }
        Returns: boolean
      }
      admin_update_course: {
        Args: {
          p_course_id: string
          p_description?: string | null
          p_is_archived?: boolean
          p_level_tag?: string | null
          p_subject_type: Database["public"]["Enums"]["subject_type"]
          p_title: string
          p_workspace_id: string
        }
        Returns: boolean
      }
      admin_update_user_profile: {
        Args: {
          p_full_name: string
          p_selected_pet_id?: string | null
          p_system_role: string
          p_target_user_id: string
          p_xp_total?: number | null
        }
        Returns: boolean
      }
      admin_update_workspace: {
        Args: {
          p_bio?: string | null
          p_default_subject: Database["public"]["Enums"]["subject_type"]
          p_name: string
          p_owner_id: string
          p_slug: string
          p_workspace_id: string
        }
        Returns: boolean
      }
      admin_upsert_workspace_member: {
        Args: {
          p_role: Database["public"]["Enums"]["workspace_role"]
          p_user_email: string
          p_workspace_id: string
        }
        Returns: string
      }
      approve_teacher_request: {
        Args: { p_admin_note?: string | null; p_request_id: string }
        Returns: {
          workspace_id: string
          workspace_slug: string
        }[]
      }
      award_student_xp: {
        Args: {
          p_dedupe_key?: string | null
          p_metadata?: Json
          p_score?: number
          p_source: string
          p_xp_delta: number
        }
        Returns: {
          awarded_xp: number
          capped: boolean
          daily_game_xp_used: number
          duplicate: boolean
          new_xp_total: number
        }[]
      }
      are_assignment_answers_unlocked: {
        Args: { p_assignment_id: string; p_classroom_id: string }
        Returns: boolean
      }
      can_student_access_module: {
        Args: { p_module_id: string }
        Returns: boolean
      }
      can_student_self_enroll: {
        Args: {
          p_classroom_id: string
          p_target_status: Database["public"]["Enums"]["enrollment_status"]
        }
        Returns: boolean
      }
      check_practice_question: {
        Args: {
          p_assignment_id: string
          p_classroom_id: string
          p_question_id: string
          p_student_answer: Json
        }
        Returns: {
          correct_answer_json: Json
          explanation: string
          is_correct: boolean
        }[]
      }
      clone_course: {
        Args: { p_new_title: string; p_source_course_id: string }
        Returns: string
      }
      evaluate_question_answer: {
        Args: {
          p_correct_json: Json
          p_options_json: Json
          p_student_answer: Json
          p_type: Database["public"]["Enums"]["question_type"]
        }
        Returns: boolean
      }
      get_classroom_mentionable_members: {
        Args: { p_classroom_id: string }
        Returns: {
          display_name: string
          role: string
          user_id: string
        }[]
      }
      get_quiz_review_answers: {
        Args: { p_classroom_id: string; p_submission_id: string }
        Returns: {
          correct_answer_json: Json
          explanation: string
          question_id: string
        }[]
      }
      get_student_class_sessions: {
        Args: { p_classroom_id: string }
        Returns: {
          id: string
          linked_assignment_ids: string[]
          linked_lesson_ids: string[]
          my_attendance: Json | null
          session_date: string
          session_number: number | null
          summary: string | null
          title: string
        }[]
      }
      get_student_mistake_questions: {
        Args: { p_classroom_id?: string; p_limit?: number; p_tag?: string }
        Returns: {
          classroom_id: string
          classroom_name: string
          consecutive_correct: number
          group_audio_url: string | null
          group_image_url: string | null
          group_passage: string | null
          group_title: string | null
          is_mastered: boolean
          knowledge_tags: string[]
          last_reviewed_at: string
          last_wrong_at: string
          mistake_id: string
          options_json: Json
          prompt: string
          question_id: string
          type: Database["public"]["Enums"]["question_type"]
          wrong_count: number
        }[]
      }
      get_student_question_groups: {
        Args: { p_assignment_id: string; p_classroom_id: string }
        Returns: {
          audio_transcript: string
          audio_url: string
          id: string
          image_url: string
          passage_text: string
          sort_order: number
          title: string
        }[]
      }
      get_student_quiz_questions: {
        Args: { p_assignment_id: string; p_classroom_id: string }
        Returns: {
          audio_url: string
          group_id: string
          id: string
          image_url: string
          knowledge_tags: string[]
          options_json: Json
          points: number
          prompt: string
          sort_order: number
          type: Database["public"]["Enums"]["question_type"]
        }[]
      }
      grade_and_submit_quiz: {
        Args: {
          p_answers_json: Json
          p_assignment_id: string
          p_classroom_id: string
        }
        Returns: {
          graded_details_json: Json
          max_score: number
          score: number
          submission_id: string
        }[]
      }
      is_active_student: { Args: { p_classroom_id: string }; Returns: boolean }
      is_classroom_teacher: {
        Args: { p_classroom_id: string }
        Returns: boolean
      }
      is_enrolled_in_course: { Args: { p_course_id: string }; Returns: boolean }
      is_platform_admin: { Args: Record<string, never>; Returns: boolean }
      is_workspace_member: {
        Args: { p_workspace_id: string }
        Returns: boolean
      }
      is_workspace_owner: { Args: { p_workspace_id: string }; Returns: boolean }
      join_classroom_by_invite_code: {
        Args: { p_invite_code: string }
        Returns: {
          classroom_id: string
          status: Database["public"]["Enums"]["enrollment_status"]
        }[]
      }
      lookup_classroom_by_invite_code: {
        Args: { p_invite_code: string }
        Returns: {
          classroom_id: string
          classroom_name: string
          course_title: string
          require_approval: boolean
          workspace_name: string
        }[]
      }
      normalize_answer_text: {
        Args: { p_case_sensitive?: boolean; p_text: string }
        Returns: string
      }
      redeem_teacher_invite_code: {
        Args: {
          p_bio?: string | null
          p_code: string
          p_default_subject?: Database["public"]["Enums"]["subject_type"]
          p_workspace_name: string
          p_workspace_slug: string
        }
        Returns: {
          workspace_id: string
          workspace_slug: string
        }[]
      }
      reject_teacher_request: {
        Args: { p_admin_note?: string | null; p_request_id: string }
        Returns: boolean
      }
      review_mistake_question: {
        Args: { p_mistake_id: string; p_student_answer: Json }
        Returns: {
          consecutive_correct: number
          cooldown_skipped: boolean
          correct_answer_json: Json
          explanation: string
          is_correct: boolean
          is_mastered: boolean
        }[]
      }
      get_my_system_role: { Args: Record<string, never>; Returns: string }
      teacher_add_student_by_email: {
        Args: {
          p_classroom_id: string
          p_email: string
          p_parent_name?: string | null
          p_parent_phone?: string | null
          p_student_alias?: string | null
        }
        Returns: {
          enrollment_id: string
          student_id: string
        }[]
      }
      user_has_any_workspace: {
        Args: { p_user_id?: string }
        Returns: boolean
      }
    }
    Enums: {
      assignment_type: "quiz" | "manual_task" | "mock_exam"
      enrollment_status: "pending" | "active" | "archived"
      flashcard_status: "learning" | "known"
      lesson_block_type:
        | "slide_embed"
        | "video_url"
        | "richtext"
        | "pdf"
        | "audio"
      question_type:
        | "single_choice"
        | "multi_choice"
        | "true_false"
        | "fill_blank"
        | "ordering"
        | "matching"
      quiz_mode: "practice" | "homework" | "exam"
      subject_type: "japanese" | "english" | "chinese" | "korean" | "general"
      submission_status:
        | "in_progress"
        | "submitted"
        | "graded"
        | "redo_requested"
      workspace_role: "owner" | "co_teacher" | "ta"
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
      assignment_type: ["quiz", "manual_task", "mock_exam"],
      enrollment_status: ["pending", "active", "archived"],
      flashcard_status: ["learning", "known"],
      lesson_block_type: [
        "slide_embed",
        "video_url",
        "richtext",
        "pdf",
        "audio",
      ],
      question_type: [
        "single_choice",
        "multi_choice",
        "true_false",
        "fill_blank",
        "ordering",
        "matching",
      ],
      quiz_mode: ["practice", "homework", "exam"],
      subject_type: ["japanese", "english", "chinese", "korean", "general"],
      submission_status: [
        "in_progress",
        "submitted",
        "graded",
        "redo_requested",
      ],
      workspace_role: ["owner", "co_teacher", "ta"],
    },
  },
} as const
