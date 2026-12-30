export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '17.2';
  };
  public: {
    Tables: {
      accounts: {
        Row: {
          archived_at: string | null;
          created_at: string;
          id: string;
          name: string;
          sort_order: number;
          starting_balance_cents: number;
          type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          created_at?: string;
          id?: string;
          name: string;
          sort_order?: number;
          starting_balance_cents?: number;
          type: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          archived_at?: string | null;
          created_at?: string;
          id?: string;
          name?: string;
          sort_order?: number;
          starting_balance_cents?: number;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      bookmarks: {
        Row: {
          account_id: string;
          amount_cents: number;
          category_id: string | null;
          created_at: string;
          id: string;
          note: string;
          title: string;
          to_account_id: string | null;
          type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          amount_cents: number;
          category_id?: string | null;
          created_at?: string;
          id?: string;
          note?: string;
          title?: string;
          to_account_id?: string | null;
          type: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          account_id?: string;
          amount_cents?: number;
          category_id?: string | null;
          created_at?: string;
          id?: string;
          note?: string;
          title?: string;
          to_account_id?: string | null;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'bookmarks_account';
            columns: ['account_id', 'user_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id', 'user_id'];
          },
          {
            foreignKeyName: 'bookmarks_category';
            columns: ['category_id', 'user_id', 'type'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id', 'user_id', 'kind'];
          },
          {
            foreignKeyName: 'bookmarks_to_account';
            columns: ['to_account_id', 'user_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };
      budgets: {
        Row: {
          category_id: string;
          created_at: string;
          id: string;
          kind: string;
          limit_cents: number | null;
          month: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          created_at?: string;
          id?: string;
          kind?: string;
          limit_cents?: number | null;
          month: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          category_id?: string;
          created_at?: string;
          id?: string;
          kind?: string;
          limit_cents?: number | null;
          month?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'budgets_category';
            columns: ['category_id', 'user_id', 'kind'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id', 'user_id', 'kind'];
          },
        ];
      };
      categories: {
        Row: {
          archived_at: string | null;
          color: string;
          created_at: string;
          icon: string;
          id: string;
          kind: string;
          name: string;
          sort_order: number;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          color?: string;
          created_at?: string;
          icon?: string;
          id?: string;
          kind: string;
          name: string;
          sort_order?: number;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          archived_at?: string | null;
          color?: string;
          created_at?: string;
          icon?: string;
          id?: string;
          kind?: string;
          name?: string;
          sort_order?: number;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      push_devices: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: string;
          p256dh: string;
          session_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: string;
          p256dh: string;
          session_id?: string;
          user_id?: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: string;
          p256dh?: string;
          session_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'push_devices_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'splitwise_connections';
            referencedColumns: ['user_id'];
          },
        ];
      };
      recurring_rules: {
        Row: {
          account_id: string;
          amount_cents: number;
          category_id: string | null;
          created_at: string;
          end_date: string | null;
          frequency: string;
          id: string;
          next_date: string;
          note: string;
          paused: boolean;
          start_date: string;
          title: string;
          to_account_id: string | null;
          type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          amount_cents: number;
          category_id?: string | null;
          created_at?: string;
          end_date?: string | null;
          frequency: string;
          id?: string;
          next_date: string;
          note?: string;
          paused?: boolean;
          start_date: string;
          title?: string;
          to_account_id?: string | null;
          type: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          account_id?: string;
          amount_cents?: number;
          category_id?: string | null;
          created_at?: string;
          end_date?: string | null;
          frequency?: string;
          id?: string;
          next_date?: string;
          note?: string;
          paused?: boolean;
          start_date?: string;
          title?: string;
          to_account_id?: string | null;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'recurring_rules_account';
            columns: ['account_id', 'user_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id', 'user_id'];
          },
          {
            foreignKeyName: 'recurring_rules_category';
            columns: ['category_id', 'user_id', 'type'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id', 'user_id', 'kind'];
          },
          {
            foreignKeyName: 'recurring_rules_to_account';
            columns: ['to_account_id', 'user_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };
      settings: {
        Row: {
          created_at: string;
          display_name: string;
          id: string;
          last_account_id: string | null;
          last_backup_at: string | null;
          month_start_day: number;
          theme: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name: string;
          id?: string;
          last_account_id?: string | null;
          last_backup_at?: string | null;
          month_start_day?: number;
          theme?: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string;
          id?: string;
          last_account_id?: string | null;
          last_backup_at?: string | null;
          month_start_day?: number;
          theme?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'settings_last_account';
            columns: ['last_account_id', 'user_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };
      splitwise_connections: {
        Row: {
          created_at: string;
          is_connected: boolean;
          last_sync_at: string | null;
          push_key: string | null;
          start_date: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          is_connected?: boolean;
          last_sync_at?: string | null;
          push_key?: string | null;
          start_date?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          is_connected?: boolean;
          last_sync_at?: string | null;
          push_key?: string | null;
          start_date?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      splitwise_imports: {
        Row: {
          amount_cents: number | null;
          created_at: string;
          date: string;
          external_id: number;
          external_updated_at: string;
          id: string;
          reason: string | null;
          status: string;
          title: string;
          transaction_id: string | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents?: number | null;
          created_at?: string;
          date: string;
          external_id: number;
          external_updated_at: string;
          id?: string;
          reason?: string | null;
          status: string;
          title?: string;
          transaction_id?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          amount_cents?: number | null;
          created_at?: string;
          date?: string;
          external_id?: number;
          external_updated_at?: string;
          id?: string;
          reason?: string | null;
          status?: string;
          title?: string;
          transaction_id?: string | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'splitwise_imports_transaction';
            columns: ['transaction_id', 'user_id'];
            isOneToOne: false;
            referencedRelation: 'transactions';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };
      splitwise_syncs: {
        Row: {
          added: number;
          deleted: number;
          failed: number;
          finished_at: string;
          id: string;
          not_imported: number;
          problem: string | null;
          updated: number;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          added?: number;
          deleted?: number;
          failed?: number;
          finished_at?: string;
          id?: string;
          not_imported?: number;
          problem?: string | null;
          updated?: number;
          user_id: string;
        };
        Update: {
          added?: number;
          deleted?: number;
          failed?: number;
          finished_at?: string;
          id?: string;
          not_imported?: number;
          problem?: string | null;
          updated?: number;
          user_id?: string;
        };
        Relationships: [];
      };
      transactions: {
        Row: {
          account_id: string;
          amount_cents: number;
          category_id: string | null;
          created_at: string;
          date: string;
          deleted_at: string | null;
          id: string;
          note: string;
          recurring_date: string | null;
          recurring_rule_id: string | null;
          source: string;
          title: string;
          to_account_id: string | null;
          type: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          account_id: string;
          amount_cents: number;
          category_id?: string | null;
          created_at?: string;
          date: string;
          deleted_at?: string | null;
          id?: string;
          note?: string;
          recurring_date?: string | null;
          recurring_rule_id?: string | null;
          source?: string;
          title?: string;
          to_account_id?: string | null;
          type: string;
          updated_at?: string;
          user_id?: string;
        };
        Update: {
          account_id?: string;
          amount_cents?: number;
          category_id?: string | null;
          created_at?: string;
          date?: string;
          deleted_at?: string | null;
          id?: string;
          note?: string;
          recurring_date?: string | null;
          recurring_rule_id?: string | null;
          source?: string;
          title?: string;
          to_account_id?: string | null;
          type?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'transactions_account';
            columns: ['account_id', 'user_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id', 'user_id'];
          },
          {
            foreignKeyName: 'transactions_category';
            columns: ['category_id', 'user_id', 'type'];
            isOneToOne: false;
            referencedRelation: 'categories';
            referencedColumns: ['id', 'user_id', 'kind'];
          },
          {
            foreignKeyName: 'transactions_recurring_rule';
            columns: ['recurring_rule_id', 'user_id'];
            isOneToOne: false;
            referencedRelation: 'recurring_rules';
            referencedColumns: ['id', 'user_id'];
          },
          {
            foreignKeyName: 'transactions_to_account';
            columns: ['to_account_id', 'user_id'];
            isOneToOne: false;
            referencedRelation: 'accounts';
            referencedColumns: ['id', 'user_id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      add_due_entries: { Args: Record<PropertyKey, never>; Returns: number };
      apply_splitwise: {
        Args: {
          changes: Json;
          failed_count: number;
          sync_problem?: string;
          synced_until: string;
          target_user: string;
        };
        Returns: Json;
      };
      approve_import: {
        Args: {
          account: string;
          category: string;
          entry_id: string;
          entry_note: string;
          import_id: string;
        };
        Returns: undefined;
      };
      delete_my_user: { Args: Record<PropertyKey, never>; Returns: undefined };
      disconnect_splitwise: {
        Args: { delete_entries: boolean };
        Returns: undefined;
      };
      merge_category: {
        Args: { from_id: string; into_id: string };
        Returns: undefined;
      };
      next_occurrence: {
        Args: { after: string; frequency: string; start_date: string };
        Returns: string;
      };
      order_accounts: { Args: { ids: string[] }; Returns: undefined };
      order_categories: { Args: { ids: string[] }; Returns: undefined };
      restore_backup: { Args: { backup: Json }; Returns: undefined };
      review_import: {
        Args: { decision: string; import_id: string };
        Returns: undefined;
      };
      scheduled_sync_connection: {
        Args: { token: string };
        Returns: {
          is_connected: boolean;
          last_sync_at: string;
          start_date: string;
          user_id: string;
        }[];
      };
      set_up_user: { Args: { display_name: string }; Returns: undefined };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  'public'
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
