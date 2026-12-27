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
      actes_record_import_staging: {
        Row: {
          payload: NonNullable<Json>
          row_index: number
          table_name: string
        }
        ComputedFields: never
        Insert: {
          payload: NonNullable<Json>
          row_index: number
          table_name: string
        }
        Update: {
          payload?: NonNullable<Json>
          row_index?: number
          table_name?: string
        }
        Relationships: []
      }
      acts_engineers: {
        Row: {
          added_via: string | null
          bio: string | null
          city: string | null
          created_at: string
          email: string | null
          extra_locations: string[]
          governorate: string | null
          grad_year: number | null
          id: string
          kind: string
          name: string
          phone: string
          photo_url: string | null
          projects: NonNullable<Json>
          qualifications: string | null
          reject_reason: string | null
          services: string[]
          skills: string[]
          specialty: string
          status: string
          tools: string[]
          university: string | null
          updated_at: string
          years_exp: number
        }
        ComputedFields: never
        Insert: {
          added_via?: string | null
          bio?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          extra_locations?: string[]
          governorate?: string | null
          grad_year?: number | null
          id?: string
          kind?: string
          name: string
          phone: string
          photo_url?: string | null
          projects?: NonNullable<Json>
          qualifications?: string | null
          reject_reason?: string | null
          services?: string[]
          skills?: string[]
          specialty: string
          status?: string
          tools?: string[]
          university?: string | null
          updated_at?: string
          years_exp?: number
        }
        Update: {
          added_via?: string | null
          bio?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          extra_locations?: string[]
          governorate?: string | null
          grad_year?: number | null
          id?: string
          kind?: string
          name?: string
          phone?: string
          photo_url?: string | null
          projects?: NonNullable<Json>
          qualifications?: string | null
          reject_reason?: string | null
          services?: string[]
          skills?: string[]
          specialty?: string
          status?: string
          tools?: string[]
          university?: string | null
          updated_at?: string
          years_exp?: number
        }
        Relationships: []
      }
      acts_options: {
        Row: {
          created_at: string
          kind: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          kind: string
          value: string
        }
        Update: {
          created_at?: string
          kind?: string
          value?: string
        }
        Relationships: []
      }
      acts_review_reports: {
        Row: {
          created_at: string
          id: string
          reason: string
          resolved: boolean
          review_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason: string
          resolved?: boolean
          review_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          resolved?: boolean
          review_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "acts_review_reports_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "acts_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      acts_reviews: {
        Row: {
          comment: string | null
          created_at: string
          engineer_id: string
          hidden: boolean
          id: string
          professionalism: number
          punctuality: number
          quality: number
          rating: number
          request_id: string
          responsiveness: number
          reviewer_name: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          engineer_id: string
          hidden?: boolean
          id?: string
          professionalism: number
          punctuality: number
          quality: number
          rating: number
          request_id: string
          responsiveness: number
          reviewer_name?: string | null
        }
        Update: {
          comment?: string | null
          created_at?: string
          engineer_id?: string
          hidden?: boolean
          id?: string
          professionalism?: number
          punctuality?: number
          quality?: number
          rating?: number
          request_id?: string
          responsiveness?: number
          reviewer_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "acts_reviews_engineer_id_fkey"
            columns: ["engineer_id"]
            isOneToOne: false
            referencedRelation: "acts_engineers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acts_reviews_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "acts_service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      acts_service_requests: {
        Row: {
          admin_notes: string | null
          attachments: NonNullable<Json>
          city: string | null
          completed_at: string | null
          created_at: string
          customer_id: string | null
          description: string
          engineer_id: string | null
          governorate: string | null
          id: string
          location: string | null
          name: string | null
          phone: string
          review_token: string
          service: string
          status: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          attachments?: NonNullable<Json>
          city?: string | null
          completed_at?: string | null
          created_at?: string
          customer_id?: string | null
          description?: string
          engineer_id?: string | null
          governorate?: string | null
          id?: string
          location?: string | null
          name?: string | null
          phone: string
          review_token?: string
          service: string
          status?: string
        }
        Update: {
          admin_notes?: string | null
          attachments?: NonNullable<Json>
          city?: string | null
          completed_at?: string | null
          created_at?: string
          customer_id?: string | null
          description?: string
          engineer_id?: string | null
          governorate?: string | null
          id?: string
          location?: string | null
          name?: string | null
          phone?: string
          review_token?: string
          service?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "acts_service_requests_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "acts_service_requests_engineer_id_fkey"
            columns: ["engineer_id"]
            isOneToOne: false
            referencedRelation: "acts_engineers"
            referencedColumns: ["id"]
          },
        ]
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      assistant_quote_sessions: {
        Row: {
          conversation_context: NonNullable<Json>
          created_at: string
          facts: NonNullable<Json>
          id: string
          quote_id: string | null
          revision_key: string | null
          state: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conversation_context?: NonNullable<Json>
          created_at?: string
          facts?: NonNullable<Json>
          id?: string
          quote_id?: string | null
          revision_key?: string | null
          state?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          conversation_context?: NonNullable<Json>
          created_at?: string
          facts?: NonNullable<Json>
          id?: string
          quote_id?: string | null
          revision_key?: string | null
          state?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_quote_sessions_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      assistant_study_requests: {
        Row: {
          code: string
          created_at: string
          error: string | null
          inbound_id: string | null
          provider_id: string | null
          ready: boolean
          recipient: string | null
          send_after: string | null
          session_id: string
          status: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          error?: string | null
          inbound_id?: string | null
          provider_id?: string | null
          ready?: boolean
          recipient?: string | null
          send_after?: string | null
          session_id: string
          status?: string
          storage_path: string
        }
        Update: {
          code?: string
          created_at?: string
          error?: string | null
          inbound_id?: string | null
          provider_id?: string | null
          ready?: boolean
          recipient?: string | null
          send_after?: string | null
          session_id?: string
          status?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "assistant_study_requests_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "assistant_quote_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_button_locks: {
        Row: {
          choice: string | null
          context_id: string
          created_at: string
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          choice?: string | null
          context_id: string
          created_at?: string
          phone?: string | null
        }
        Update: {
          choice?: string | null
          context_id?: string
          created_at?: string
          phone?: string | null
        }
        Relationships: []
      }
      bot_steps: {
        Row: {
          active: boolean
          body: string
          created_at: string
          id: string
          kind: string
          list_button: string | null
          options: NonNullable<Json>
          section: string | null
          trigger_id: string | null
          trigger_key: string | null
          trigger_title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          body?: string
          created_at?: string
          id?: string
          kind?: string
          list_button?: string | null
          options?: NonNullable<Json>
          section?: string | null
          trigger_id?: string | null
          trigger_key?: string | null
          trigger_title?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          body?: string
          created_at?: string
          id?: string
          kind?: string
          list_button?: string | null
          options?: NonNullable<Json>
          section?: string | null
          trigger_id?: string | null
          trigger_key?: string | null
          trigger_title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      bot_texts: {
        Row: {
          btn_desc: string | null
          btn_id: string | null
          desc_value: string | null
          key: string
          kind: string
          msg_key: string
          original: string
          place: string | null
          section: string
          sort: number
          updated_at: string
          value: string | null
        }
        ComputedFields: never
        Insert: {
          btn_desc?: string | null
          btn_id?: string | null
          desc_value?: string | null
          key: string
          kind?: string
          msg_key: string
          original: string
          place?: string | null
          section?: string
          sort?: number
          updated_at?: string
          value?: string | null
        }
        Update: {
          btn_desc?: string | null
          btn_id?: string | null
          desc_value?: string | null
          key?: string
          kind?: string
          msg_key?: string
          original?: string
          place?: string | null
          section?: string
          sort?: number
          updated_at?: string
          value?: string | null
        }
        Relationships: []
      }
      brand_documents: {
        Row: {
          brand: string
          created_at: string
          doc_type: string
          id: string
          language: string
          product: string
          source_updated: string | null
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          brand: string
          created_at?: string
          doc_type: string
          id?: string
          language?: string
          product?: string
          source_updated?: string | null
          title: string
          url: string
        }
        Update: {
          brand?: string
          created_at?: string
          doc_type?: string
          id?: string
          language?: string
          product?: string
          source_updated?: string | null
          title?: string
          url?: string
        }
        Relationships: []
      }
      catalog_chunks: {
        Row: {
          catalog_id: string
          content: string
          embedding: string | null
          fts: unknown
          id: string
          page: number
        }
        ComputedFields: never
        Insert: {
          catalog_id: string
          content: string
          embedding?: string | null
          fts?: never
          id?: string
          page: number
        }
        Update: {
          catalog_id?: string
          content?: string
          embedding?: string | null
          fts?: never
          id?: string
          page?: number
        }
        Relationships: [
          {
            foreignKeyName: "catalog_chunks_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "catalogs"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_items: {
        Row: {
          active: boolean
          auto_rules: NonNullable<Json>
          category: string
          category_title: string | null
          key: string
          kind: string
          label: string | null
          name: string
          pdf_url: string | null
          price: number | null
          sort: number
          specs: NonNullable<Json>
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          auto_rules?: NonNullable<Json>
          category?: string
          category_title?: string | null
          key: string
          kind?: string
          label?: string | null
          name: string
          pdf_url?: string | null
          price?: number | null
          sort?: number
          specs?: NonNullable<Json>
          unit?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          auto_rules?: NonNullable<Json>
          category?: string
          category_title?: string | null
          key?: string
          kind?: string
          label?: string | null
          name?: string
          pdf_url?: string | null
          price?: number | null
          sort?: number
          specs?: NonNullable<Json>
          unit?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      catalog_profiles: {
        Row: {
          catalog_id: string
          embedding: string | null
          specs: NonNullable<Json>
          summary_ar: string
          summary_en: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          catalog_id: string
          embedding?: string | null
          specs?: NonNullable<Json>
          summary_ar?: string
          summary_en?: string
          updated_at?: string
        }
        Update: {
          catalog_id?: string
          embedding?: string | null
          specs?: NonNullable<Json>
          summary_ar?: string
          summary_en?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalog_profiles_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: true
            referencedRelation: "catalogs"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_sync_skips: {
        Row: {
          created_at: string
          reason: string
          source_id: string
          source_rev: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reason: string
          source_id: string
          source_rev?: string | null
        }
        Update: {
          created_at?: string
          reason?: string
          source_id?: string
          source_rev?: string | null
        }
        Relationships: []
      }
      catalogs: {
        Row: {
          category_id: string | null
          cover_path: string | null
          created_at: string
          description: string
          file_path: string
          file_sha256: string | null
          id: string
          keywords: string
          language: string
          page_count: number
          source_id: string | null
          source_rev: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          cover_path?: string | null
          created_at?: string
          description?: string
          file_path: string
          file_sha256?: string | null
          id?: string
          keywords?: string
          language?: string
          page_count?: number
          source_id?: string | null
          source_rev?: string | null
          title: string
        }
        Update: {
          category_id?: string | null
          cover_path?: string | null
          created_at?: string
          description?: string
          file_path?: string
          file_sha256?: string | null
          id?: string
          keywords?: string
          language?: string
          page_count?: number
          source_id?: string | null
          source_rev?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogs_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      cloud_accounts: {
        Row: {
          account_type: string
          created_at: string
          display_name: string
          id: string
          password_hash: string
          phone: string
          session_version: number
          username: string
        }
        ComputedFields: never
        Insert: {
          account_type?: string
          created_at?: string
          display_name: string
          id?: string
          password_hash: string
          phone: string
          session_version?: number
          username: string
        }
        Update: {
          account_type?: string
          created_at?: string
          display_name?: string
          id?: string
          password_hash?: string
          phone?: string
          session_version?: number
          username?: string
        }
        Relationships: []
      }
      cloud_login_attempts: {
        Row: {
          created_at: string
          id: string
          phone_hash: string
          requester_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          phone_hash: string
          requester_hash: string
        }
        Update: {
          created_at?: string
          id?: string
          phone_hash?: string
          requester_hash?: string
        }
        Relationships: []
      }
      cloud_station_access: {
        Row: {
          created_at: string
          email: string
          granted_by: string
          id: string
          role: string
          system_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          granted_by?: string
          id?: string
          role?: string
          system_id: string
        }
        Update: {
          created_at?: string
          email?: string
          granted_by?: string
          id?: string
          role?: string
          system_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cloud_station_access_system_id_fkey"
            columns: ["system_id"]
            isOneToOne: false
            referencedRelation: "monitored_systems"
            referencedColumns: ["id"]
          },
        ]
      }
      cloud_station_requests: {
        Row: {
          brand: string
          created_at: string
          decided_at: string | null
          email: string
          id: string
          serial: string
          station_id: string
          station_name: string
          status: string
          system_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand: string
          created_at?: string
          decided_at?: string | null
          email: string
          id?: string
          serial?: string
          station_id: string
          station_name?: string
          status?: string
          system_id?: string | null
          user_id: string
        }
        Update: {
          brand?: string
          created_at?: string
          decided_at?: string | null
          email?: string
          id?: string
          serial?: string
          station_id?: string
          station_name?: string
          status?: string
          system_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cloud_station_requests_system_id_fkey"
            columns: ["system_id"]
            isOneToOne: false
            referencedRelation: "monitored_systems"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cloud_station_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "cloud_users"
            referencedColumns: ["id"]
          },
        ]
      }
      cloud_users: {
        Row: {
          account_type: string
          created_at: string
          display_name: string
          email: string
          id: string
          password_hash: string | null
          phone: string | null
          session_version: number
          username: string
        }
        ComputedFields: never
        Insert: {
          account_type?: string
          created_at?: string
          display_name: string
          email: string
          id?: string
          password_hash?: string | null
          phone?: string | null
          session_version?: number
          username: string
        }
        Update: {
          account_type?: string
          created_at?: string
          display_name?: string
          email?: string
          id?: string
          password_hash?: string | null
          phone?: string | null
          session_version?: number
          username?: string
        }
        Relationships: []
      }
      cloud_verifications: {
        Row: {
          attempts: number
          code_hash: string
          consumed_at: string | null
          created_at: string
          expires_at: string
          id: string
          phone: string
          requester_hash: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          consumed_at?: string | null
          created_at?: string
          expires_at: string
          id?: string
          phone: string
          requester_hash?: string | null
        }
        Update: {
          attempts?: number
          code_hash?: string
          consumed_at?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          phone?: string
          requester_hash?: string | null
        }
        Relationships: []
      }
      customer_document_requests: {
        Row: {
          code: string
          created_at: string
          error: string | null
          fingerprint: string
          inbound_id: string | null
          kind: string
          provider_id: string | null
          quote_id: string | null
          ready: boolean
          recipient: string | null
          send_after: string | null
          snapshot: NonNullable<Json>
          status: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          error?: string | null
          fingerprint: string
          inbound_id?: string | null
          kind: string
          provider_id?: string | null
          quote_id?: string | null
          ready?: boolean
          recipient?: string | null
          send_after?: string | null
          snapshot: NonNullable<Json>
          status?: string
          storage_path: string
        }
        Update: {
          code?: string
          created_at?: string
          error?: string | null
          fingerprint?: string
          inbound_id?: string | null
          kind?: string
          provider_id?: string | null
          quote_id?: string | null
          ready?: boolean
          recipient?: string | null
          send_after?: string | null
          snapshot?: NonNullable<Json>
          status?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "customer_document_requests_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_push_tokens: {
        Row: {
          created_at: string
          id: string
          phone: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          phone: string
          token: string
        }
        Update: {
          created_at?: string
          id?: string
          phone?: string
          token?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          app_chat: boolean
          blocked: boolean
          bot_paused: boolean
          city: string | null
          created_at: string
          deleted_at: string | null
          hidden_before: string | null
          id: string
          last_at: string
          last_message: string | null
          name: string | null
          notes: string | null
          phone: string
          stage: string
          support_mode: boolean
          system: string | null
          unread: number
        }
        ComputedFields: never
        Insert: {
          app_chat?: boolean
          blocked?: boolean
          bot_paused?: boolean
          city?: string | null
          created_at?: string
          deleted_at?: string | null
          hidden_before?: string | null
          id?: string
          last_at?: string
          last_message?: string | null
          name?: string | null
          notes?: string | null
          phone: string
          stage?: string
          support_mode?: boolean
          system?: string | null
          unread?: number
        }
        Update: {
          app_chat?: boolean
          blocked?: boolean
          bot_paused?: boolean
          city?: string | null
          created_at?: string
          deleted_at?: string | null
          hidden_before?: string | null
          id?: string
          last_at?: string
          last_message?: string | null
          name?: string | null
          notes?: string | null
          phone?: string
          stage?: string
          support_mode?: boolean
          system?: string | null
          unread?: number
        }
        Relationships: []
      }
      desk_app_settings: {
        Row: {
          key: string
          text_value: string | null
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          key: string
          text_value?: string | null
          updated_at?: string
          value: number
        }
        Update: {
          key?: string
          text_value?: string | null
          updated_at?: string
          value?: number
        }
        Relationships: []
      }
      desk_device_login_limits: {
        Row: {
          attempts: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          attempts: number
          key: string
          window_start?: string
        }
        Update: {
          attempts?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      desk_team_devices: {
        Row: {
          created_at: string
          decided_at: string | null
          expires_at: string
          id: string
          label: string
          match_code: string
          status: string
          team_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          expires_at?: string
          id?: string
          label: string
          match_code: string
          status?: string
          team_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          expires_at?: string
          id?: string
          label?: string
          match_code?: string
          status?: string
          team_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "desk_team_devices_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "user_team"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          cloud_system_id: string | null
          created_at: string
          customer_id: string
          direction: string
          file_name: string | null
          id: string
          kind: string
          media_id: string | null
          media_url: string | null
          mime: string | null
          text: string
        }
        ComputedFields: never
        Insert: {
          cloud_system_id?: string | null
          created_at?: string
          customer_id: string
          direction?: string
          file_name?: string | null
          id?: string
          kind?: string
          media_id?: string | null
          media_url?: string | null
          mime?: string | null
          text?: string
        }
        Update: {
          cloud_system_id?: string | null
          created_at?: string
          customer_id?: string
          direction?: string
          file_name?: string | null
          id?: string
          kind?: string
          media_id?: string | null
          media_url?: string | null
          mime?: string | null
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_cloud_system_id_fkey"
            columns: ["cloud_system_id"]
            isOneToOne: false
            referencedRelation: "monitored_systems"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      migration_user_identities: {
        Row: {
          auth_user_id: string | null
          email: string
          linked_at: string | null
          original_user_id: string
        }
        ComputedFields: never
        Insert: {
          auth_user_id?: string | null
          email: string
          linked_at?: string | null
          original_user_id: string
        }
        Update: {
          auth_user_id?: string | null
          email?: string
          linked_at?: string | null
          original_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "migration_user_identities_original_user_id_fkey"
            columns: ["original_user_id"]
            isOneToOne: true
            referencedRelation: "user_team"
            referencedColumns: ["id"]
          },
        ]
      }
      monitored_systems: {
        Row: {
          active: boolean
          brand: string
          created_at: string
          customer_name: string
          customer_phone: string
          expected_daily_kwh: number | null
          id: string
          last_seen_at: string | null
          polled_at: string | null
          serial: string
          sms_alerts: boolean
          station_id: string
          tariff_per_kwh: number
          weekly_report: boolean
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          brand?: string
          created_at?: string
          customer_name?: string
          customer_phone?: string
          expected_daily_kwh?: number | null
          id?: string
          last_seen_at?: string | null
          polled_at?: string | null
          serial?: string
          sms_alerts?: boolean
          station_id?: string
          tariff_per_kwh?: number
          weekly_report?: boolean
        }
        Update: {
          active?: boolean
          brand?: string
          created_at?: string
          customer_name?: string
          customer_phone?: string
          expected_daily_kwh?: number | null
          id?: string
          last_seen_at?: string | null
          polled_at?: string | null
          serial?: string
          sms_alerts?: boolean
          station_id?: string
          tariff_per_kwh?: number
          weekly_report?: boolean
        }
        Relationships: []
      }
      noc_presentations: {
        Row: {
          id: string
          settings: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id: string
          settings?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          id?: string
          settings?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          payload: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          payload?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          amount: string | null
          city: string | null
          created_at: string
          customer_id: string | null
          decided_at: string | null
          details: string | null
          id: string
          invoice_no: string | null
          method: string | null
          name: string | null
          phone: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount?: string | null
          city?: string | null
          created_at?: string
          customer_id?: string | null
          decided_at?: string | null
          details?: string | null
          id?: string
          invoice_no?: string | null
          method?: string | null
          name?: string | null
          phone: string
          status?: string
        }
        Update: {
          amount?: string | null
          city?: string | null
          created_at?: string
          customer_id?: string | null
          decided_at?: string | null
          details?: string | null
          id?: string
          invoice_no?: string | null
          method?: string | null
          name?: string | null
          phone?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      orders_legacy: {
        Row: {
          created_at: string
          id: string
          payload: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          payload?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      preset_reports: {
        Row: {
          file_name: string
          kind: string
          path: string
          preset_title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          file_name: string
          kind: string
          path: string
          preset_title: string
          updated_at?: string
        }
        Update: {
          file_name?: string
          kind?: string
          path?: string
          preset_title?: string
          updated_at?: string
        }
        Relationships: []
      }
      quotes: {
        Row: {
          city: string | null
          created_at: string
          created_by_team_id: string | null
          created_via: string | null
          customer_id: string | null
          customer_name: string | null
          id: string
          items: NonNullable<Json>
          notes: string | null
          phone: string | null
          quote_no: string
          total: number
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          created_by_team_id?: string | null
          created_via?: string | null
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          items?: NonNullable<Json>
          notes?: string | null
          phone?: string | null
          quote_no?: string
          total?: number
        }
        Update: {
          city?: string | null
          created_at?: string
          created_by_team_id?: string | null
          created_via?: string | null
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          items?: NonNullable<Json>
          notes?: string | null
          phone?: string | null
          quote_no?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotes_created_by_team_id_fkey"
            columns: ["created_by_team_id"]
            isOneToOne: false
            referencedRelation: "user_team"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      report_requests: {
        Row: {
          azimuth: string | null
          city: string | null
          created_at: string
          customer_id: string | null
          file_name: string | null
          file_path: string | null
          id: string
          kind: string
          lat: number | null
          loads: Json | null
          lon: number | null
          name: string | null
          phone: string
          sent_at: string | null
          status: string
          system_label: string | null
          tilt: number | null
        }
        ComputedFields: never
        Insert: {
          azimuth?: string | null
          city?: string | null
          created_at?: string
          customer_id?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          kind?: string
          lat?: number | null
          loads?: Json | null
          lon?: number | null
          name?: string | null
          phone: string
          sent_at?: string | null
          status?: string
          system_label?: string | null
          tilt?: number | null
        }
        Update: {
          azimuth?: string | null
          city?: string | null
          created_at?: string
          customer_id?: string | null
          file_name?: string | null
          file_path?: string | null
          id?: string
          kind?: string
          lat?: number | null
          loads?: Json | null
          lon?: number | null
          name?: string | null
          phone?: string
          sent_at?: string | null
          status?: string
          system_label?: string | null
          tilt?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "report_requests_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      social_accounts: {
        Row: {
          created_at: string
          created_by: string
          destination: string
          id: string
          name: string
          platform: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          destination?: string
          id?: string
          name: string
          platform: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          destination?: string
          id?: string
          name?: string
          platform?: string
          status?: string
        }
        Relationships: []
      }
      social_login_limits: {
        Row: {
          attempts: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          key: string
          window_start?: string
        }
        Update: {
          attempts?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      social_media_assets: {
        Row: {
          created_at: string
          created_by: string
          id: string
          mime_type: string
          name: string
          path: string
          size_bytes: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          mime_type: string
          name: string
          path: string
          size_bytes: number
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          mime_type?: string
          name?: string
          path?: string
          size_bytes?: number
        }
        Relationships: []
      }
      social_posts: {
        Row: {
          account_ids: string[]
          content: string
          created_at: string
          created_by: string
          id: string
          media_ids: string[]
          platforms: string[]
          results: NonNullable<Json>
          scheduled_at: string | null
          status: string
          updated_at: string
          variants: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          account_ids?: string[]
          content?: string
          created_at?: string
          created_by: string
          id?: string
          media_ids?: string[]
          platforms?: string[]
          results?: NonNullable<Json>
          scheduled_at?: string | null
          status?: string
          updated_at?: string
          variants?: NonNullable<Json>
        }
        Update: {
          account_ids?: string[]
          content?: string
          created_at?: string
          created_by?: string
          id?: string
          media_ids?: string[]
          platforms?: string[]
          results?: NonNullable<Json>
          scheduled_at?: string | null
          status?: string
          updated_at?: string
          variants?: NonNullable<Json>
        }
        Relationships: []
      }
      social_publish_attempts: {
        Row: {
          account_id: string | null
          created_at: string
          id: string
          message: string
          platform: string
          post_id: string
          provider_id: string | null
          state: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          created_at?: string
          id?: string
          message?: string
          platform: string
          post_id: string
          provider_id?: string | null
          state: string
        }
        Update: {
          account_id?: string | null
          created_at?: string
          id?: string
          message?: string
          platform?: string
          post_id?: string
          provider_id?: string | null
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_publish_attempts_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "social_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_publish_attempts_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      social_user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["social_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["social_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["social_role"]
          user_id?: string
        }
        Relationships: []
      }
      social_workspace_settings: {
        Row: {
          id: boolean
          timezone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          timezone?: string | null
          updated_at?: string
        }
        Update: {
          id?: boolean
          timezone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      station_noc_metadata: {
        Row: {
          city: string | null
          hidden: boolean
          system_id: string
          vital: boolean
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          hidden?: boolean
          system_id: string
          vital?: boolean
        }
        Update: {
          city?: string | null
          hidden?: boolean
          system_id?: string
          vital?: boolean
        }
        Relationships: []
      }
      station_portal_links: {
        Row: {
          created_at: string
          customer_phone: string
          expires_at: string
          id: string
          payload: NonNullable<Json>
          revoked_at: string | null
          system_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_phone: string
          expires_at: string
          id?: string
          payload?: NonNullable<Json>
          revoked_at?: string | null
          system_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          customer_phone?: string
          expires_at?: string
          id?: string
          payload?: NonNullable<Json>
          revoked_at?: string | null
          system_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "station_portal_links_system_id_fkey"
            columns: ["system_id"]
            isOneToOne: false
            referencedRelation: "monitored_systems"
            referencedColumns: ["id"]
          },
        ]
      }
      station_reports: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          id: string
          payload: NonNullable<Json>
          snapshot: NonNullable<Json>
          system_id: string
          week_end: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at: string
          id?: string
          payload?: NonNullable<Json>
          snapshot: NonNullable<Json>
          system_id: string
          week_end: string
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          id?: string
          payload?: NonNullable<Json>
          snapshot?: NonNullable<Json>
          system_id?: string
          week_end?: string
        }
        Relationships: [
          {
            foreignKeyName: "station_reports_system_id_fkey"
            columns: ["system_id"]
            isOneToOne: false
            referencedRelation: "monitored_systems"
            referencedColumns: ["id"]
          },
        ]
      }
      station_sms: {
        Row: {
          attempts: number
          body: string
          created_at: string
          error: string | null
          event_key: string
          id: string
          kind: string
          next_attempt_at: string
          phone: string
          status: string
          system_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          body: string
          created_at?: string
          error?: string | null
          event_key: string
          id?: string
          kind: string
          next_attempt_at?: string
          phone: string
          status?: string
          system_id: string
        }
        Update: {
          attempts?: number
          body?: string
          created_at?: string
          error?: string | null
          event_key?: string
          id?: string
          kind?: string
          next_attempt_at?: string
          phone?: string
          status?: string
          system_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "station_sms_system_id_fkey"
            columns: ["system_id"]
            isOneToOne: false
            referencedRelation: "monitored_systems"
            referencedColumns: ["id"]
          },
        ]
      }
      study_sms: {
        Row: {
          code: string
          created_at: string
          customer: string | null
          error: string | null
          id: string
          kind: string
          phone: string
          send_after: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          customer?: string | null
          error?: string | null
          id?: string
          kind?: string
          phone: string
          send_after?: string | null
          status?: string
        }
        Update: {
          code?: string
          created_at?: string
          customer?: string | null
          error?: string | null
          id?: string
          kind?: string
          phone?: string
          send_after?: string | null
          status?: string
        }
        Relationships: []
      }
      support_devices: {
        Row: {
          created_at: string
          device_id: string
          name: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id: string
          name: string
          phone: string
        }
        Update: {
          created_at?: string
          device_id?: string
          name?: string
          phone?: string
        }
        Relationships: []
      }
      support_tickets: {
        Row: {
          assigned_to: string | null
          city: string | null
          created_at: string
          customer_id: string | null
          description: string | null
          device: string | null
          id: string
          issue_type: string | null
          media_id: string | null
          media_type: string | null
          name: string | null
          phone: string
          resolved_at: string | null
          status: string
          ticket_no: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          city?: string | null
          created_at?: string
          customer_id?: string | null
          description?: string | null
          device?: string | null
          id?: string
          issue_type?: string | null
          media_id?: string | null
          media_type?: string | null
          name?: string | null
          phone: string
          resolved_at?: string | null
          status?: string
          ticket_no?: string
        }
        Update: {
          assigned_to?: string | null
          city?: string | null
          created_at?: string
          customer_id?: string | null
          description?: string | null
          device?: string | null
          id?: string
          issue_type?: string | null
          media_id?: string | null
          media_type?: string | null
          name?: string | null
          phone?: string
          resolved_at?: string | null
          status?: string
          ticket_no?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      system_alerts: {
        Row: {
          detail: string
          id: string
          kind: string
          opened_at: string
          resolved_at: string | null
          system_id: string
        }
        ComputedFields: never
        Insert: {
          detail?: string
          id?: string
          kind: string
          opened_at?: string
          resolved_at?: string | null
          system_id: string
        }
        Update: {
          detail?: string
          id?: string
          kind?: string
          opened_at?: string
          resolved_at?: string | null
          system_id?: string
        }
        Relationships: []
      }
      system_daily: {
        Row: {
          day: string
          empty_at: string | null
          expected_kwh: number | null
          pv_kwh: number
          system_id: string
        }
        ComputedFields: never
        Insert: {
          day: string
          empty_at?: string | null
          expected_kwh?: number | null
          pv_kwh?: number
          system_id: string
        }
        Update: {
          day?: string
          empty_at?: string | null
          expected_kwh?: number | null
          pv_kwh?: number
          system_id?: string
        }
        Relationships: []
      }
      system_readings: {
        Row: {
          battery_kw: number | null
          battery_v: number | null
          day_pv_kwh: number | null
          fault_codes: string[]
          grid_kw: number | null
          id: number
          load_kw: number | null
          pv_kw: number | null
          soc: number | null
          system_id: string
          ts: string
        }
        ComputedFields: never
        Insert: {
          battery_kw?: number | null
          battery_v?: number | null
          day_pv_kwh?: number | null
          fault_codes?: string[]
          grid_kw?: number | null
          id?: number
          load_kw?: number | null
          pv_kw?: number | null
          soc?: number | null
          system_id: string
          ts: string
        }
        Update: {
          battery_kw?: number | null
          battery_v?: number | null
          day_pv_kwh?: number | null
          fault_codes?: string[]
          grid_kw?: number | null
          id?: number
          load_kw?: number | null
          pv_kw?: number | null
          soc?: number | null
          system_id?: string
          ts?: string
        }
        Relationships: []
      }
      telemetry_poll_state: {
        Row: {
          id: string
          last_polled_at: string
        }
        ComputedFields: never
        Insert: {
          id: string
          last_polled_at?: string
        }
        Update: {
          id?: string
          last_polled_at?: string
        }
        Relationships: []
      }
      telemetry_request_state: {
        Row: {
          key: string
          next_allowed_at: string
        }
        ComputedFields: never
        Insert: {
          key: string
          next_allowed_at: string
        }
        Update: {
          key?: string
          next_allowed_at?: string
        }
        Relationships: []
      }
      user_team: {
        Row: {
          active: boolean
          created_at: string
          id: string
          name: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          name: string
          phone: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          name?: string
          phone?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_telemetry_poll: {
        Args: { p_lock_until: string; p_manual: boolean }
        Returns: boolean
      }
      consume_cloud_verification: {
        Args: { p_hash: string; p_id: string }
        Returns: string
      }
      consume_social_login_attempt: { Args: { _key: string }; Returns: boolean }
      finish_assistant_quote: {
        Args: { quote_lines: Json; quote_notes: string; session_key: string }
        Returns: string
      }
      finish_assistant_quote_revision: {
        Args: {
          expected_updated: string
          quote_lines: Json
          quote_notes: string
          session_key: string
        }
        Returns: string
      }
      match_chunks: {
        Args: { lim?: number; query_embedding: string }
        Returns: {
          catalog_id: string
          content: string
          page: number
          score: number
          title: string
        }[]
      }
      match_profiles: {
        Args: { lim?: number; query_embedding: string }
        Returns: {
          catalog_id: string
          score: number
          specs: Json
          summary_ar: string
          summary_en: string
          title: string
        }[]
      }
      patch_noc_presentation: { Args: { patch: Json }; Returns: undefined }
      release_telemetry_poll: {
        Args: { p_lock_until: string }
        Returns: undefined
      }
      reserve_cloud_account_verification: {
        Args: {
          p_hash: string
          p_id: string
          p_phone: string
          p_requester: string
        }
        Returns: string
      }
      reserve_cloud_login: {
        Args: { p_phone: string; p_requester: string }
        Returns: boolean
      }
      reserve_cloud_verification: {
        Args: {
          p_hash: string
          p_id: string
          p_phone: string
          p_requester: string
        }
        Returns: string
      }
      reserve_telemetry_poll: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      return_desk_team_attempt: { Args: { _key: string }; Returns: undefined }
      save_cloud_account: {
        Args: {
          p_hash: string
          p_mode: string
          p_name: string
          p_phone: string
          p_type: string
          p_username: string
        }
        Returns: number
      }
      search_catalog_chunks: {
        Args: { lim?: number; q: string }
        Returns: {
          catalog_id: string
          content: string
          page: number
          score: number
          title: string
        }[]
      }
      search_catalogs: {
        Args: { q: string }
        Returns: {
          id: string
          score: number
        }[]
      }
      search_chunks: {
        Args: { lim?: number; q: string }
        Returns: {
          catalog_id: string
          content: string
          page: number
          score: number
          title: string
        }[]
      }
      send_cloud_account_support: {
        Args: {
          p_id: string
          p_name: string
          p_phone: string
          p_system: string
          p_text: string
        }
        Returns: boolean
      }
      send_cloud_support: {
        Args: {
          p_id: string
          p_phone: string
          p_system: string
          p_text: string
        }
        Returns: boolean
      }
      social_has_role: {
        Args: {
          _role: Database["public"]["Enums"]["social_role"]
          _user_id: string
        }
        Returns: boolean
      }
      social_is_member: { Args: { _user_id: string }; Returns: boolean }
      take_desk_device_attempt: { Args: { _key: string }; Returns: boolean }
      take_desk_team_attempt: {
        Args: { _key: string; _limit: number; _seconds: number }
        Returns: boolean
      }
    }
    Enums: {
      social_role: "admin" | "publisher" | "editor"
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
      social_role: ["admin", "publisher", "editor"],
    },
  },
} as const
