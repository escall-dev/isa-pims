export type ProjectStatus =
  | 'planned'
  | 'active'
  | 'on_hold'
  | 'completed'
  | 'archived';

export type ProjectPriority = 'low' | 'medium' | 'high' | 'critical';

export type MilestoneType =
  | 'deliverable'
  | 'review'
  | 'deployment'
  | 'approval'
  | 'other';

export type MilestoneStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'blocked';

export type CutoffPeriod = 'first_half' | 'second_half';

export type DocumentType =
  | 'memo'
  | 'letter'
  | 'endorsement'
  | 'report'
  | 'contract'
  | 'other';

export type DocumentRoutingStatus =
  | 'received'
  | 'for_action'
  | 'for_signature'
  | 'routed'
  | 'released'
  | 'archived';

export type CalendarSourceType = 'google_calendar' | 'manual' | 'milestone';

export type UserProfile = {
  id: string;
  username: string;
  created_at: string;
  updated_at: string;
};

export type UserProfileInsert = {
  id: string;
  username: string;
  created_at?: string;
  updated_at?: string;
};

export type UserProfileUpdate = {
  id?: string;
  username?: string;
  created_at?: string;
  updated_at?: string;
};

export type Project = {
  id: string;
  user_id: string;
  title: string;
  system_code: string;
  status: ProjectStatus;
  priority: ProjectPriority;
  start_date: string | null;
  target_end_date: string | null;
  created_at: string;
  updated_at: string;
};

export type ProjectInsert = {
  id?: string;
  user_id?: string;
  title: string;
  system_code: string;
  status?: ProjectStatus;
  priority?: ProjectPriority;
  start_date?: string | null;
  target_end_date?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type ProjectUpdate = {
  id?: string;
  user_id?: string;
  title?: string;
  system_code?: string;
  status?: ProjectStatus;
  priority?: ProjectPriority;
  start_date?: string | null;
  target_end_date?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type ProjectMilestone = {
  id: string;
  user_id: string;
  project_id: string;
  title: string;
  milestone_type: MilestoneType;
  due_date: string | null;
  completed_at: string | null;
  status: MilestoneStatus;
  created_at: string;
  updated_at: string;
};

export type ProjectMilestoneInsert = {
  id?: string;
  user_id?: string;
  project_id: string;
  title: string;
  milestone_type?: MilestoneType;
  due_date?: string | null;
  completed_at?: string | null;
  status?: MilestoneStatus;
  created_at?: string;
  updated_at?: string;
};

export type ProjectMilestoneUpdate = {
  id?: string;
  user_id?: string;
  project_id?: string;
  title?: string;
  milestone_type?: MilestoneType;
  due_date?: string | null;
  completed_at?: string | null;
  status?: MilestoneStatus;
  created_at?: string;
  updated_at?: string;
};

export type IpcrTarget = {
  id: string;
  user_id: string;
  semester_label: string;
  mfo_category: string;
  target_description: string;
  target_count: number;
  current_count: number;
  created_at: string;
  updated_at: string;
};

export type IpcrTargetInsert = {
  id?: string;
  user_id?: string;
  semester_label: string;
  mfo_category: string;
  target_description: string;
  target_count?: number;
  current_count?: number;
  created_at?: string;
  updated_at?: string;
};

export type IpcrTargetUpdate = {
  id?: string;
  user_id?: string;
  semester_label?: string;
  mfo_category?: string;
  target_description?: string;
  target_count?: number;
  current_count?: number;
  created_at?: string;
  updated_at?: string;
};

export type DailyLog = {
  id: string;
  user_id: string;
  project_id: string | null;
  ipcr_target_id: string | null;
  log_date: string;
  raw_note: string;
  formal_output: string | null;
  cutoff_period: CutoffPeriod;
  created_at: string;
  updated_at: string;
};

export type DailyLogInsert = {
  id?: string;
  user_id?: string;
  project_id?: string | null;
  ipcr_target_id?: string | null;
  log_date?: string;
  raw_note: string;
  formal_output?: string | null;
  cutoff_period: CutoffPeriod;
  created_at?: string;
  updated_at?: string;
};

export type DailyLogUpdate = {
  id?: string;
  user_id?: string;
  project_id?: string | null;
  ipcr_target_id?: string | null;
  log_date?: string;
  raw_note?: string;
  formal_output?: string | null;
  cutoff_period?: CutoffPeriod;
  created_at?: string;
  updated_at?: string;
};

export type MovFile = {
  id: string;
  user_id: string;
  daily_log_id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  created_at: string;
};

export type MovFileInsert = {
  id?: string;
  user_id?: string;
  daily_log_id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  created_at?: string;
};

export type MovFileUpdate = {
  id?: string;
  user_id?: string;
  daily_log_id?: string;
  storage_path?: string;
  file_name?: string;
  mime_type?: string;
  file_size_bytes?: number;
  created_at?: string;
};

export type DocumentRouting = {
  id: string;
  user_id: string;
  control_number: string;
  subject: string;
  document_type: DocumentType;
  date_received: string;
  due_date: string | null;
  pending_signatory: string | null;
  status: DocumentRoutingStatus;
  remarks: string | null;
  created_at: string;
  updated_at: string;
};

export type DocumentRoutingInsert = {
  id?: string;
  user_id?: string;
  control_number: string;
  subject: string;
  document_type?: DocumentType;
  date_received?: string;
  due_date?: string | null;
  pending_signatory?: string | null;
  status?: DocumentRoutingStatus;
  remarks?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type DocumentRoutingUpdate = {
  id?: string;
  user_id?: string;
  control_number?: string;
  subject?: string;
  document_type?: DocumentType;
  date_received?: string;
  due_date?: string | null;
  pending_signatory?: string | null;
  status?: DocumentRoutingStatus;
  remarks?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type CalendarBlock = {
  id: string;
  user_id: string;
  external_event_id: string | null;
  title: string;
  start_time: string;
  end_time: string;
  source_type: CalendarSourceType;
  project_id: string | null;
  synced_at: string | null;
  created_at: string;
  updated_at: string;
};

export type CalendarBlockInsert = {
  id?: string;
  user_id?: string;
  external_event_id?: string | null;
  title: string;
  start_time: string;
  end_time: string;
  source_type?: CalendarSourceType;
  project_id?: string | null;
  synced_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type CalendarBlockUpdate = {
  id?: string;
  user_id?: string;
  external_event_id?: string | null;
  title?: string;
  start_time?: string;
  end_time?: string;
  source_type?: CalendarSourceType;
  project_id?: string | null;
  synced_at?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '17.2';
  };
  public: {
    Tables: {
      user_profiles: {
        Row: UserProfile;
        ComputedFields: never;
        Insert: UserProfileInsert;
        Update: UserProfileUpdate;
        Relationships: [];
      };
      projects: {
        Row: Project;
        ComputedFields: never;
        Insert: ProjectInsert;
        Update: ProjectUpdate;
        Relationships: [];
      };
      project_milestones: {
        Row: ProjectMilestone;
        ComputedFields: never;
        Insert: ProjectMilestoneInsert;
        Update: ProjectMilestoneUpdate;
        Relationships: [
          {
            foreignKeyName: 'project_milestones_project_id_fkey';
            columns: ['project_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id'];
          },
        ];
      };
      ipcr_targets: {
        Row: IpcrTarget;
        ComputedFields: never;
        Insert: IpcrTargetInsert;
        Update: IpcrTargetUpdate;
        Relationships: [];
      };
      daily_logs: {
        Row: DailyLog;
        ComputedFields: never;
        Insert: DailyLogInsert;
        Update: DailyLogUpdate;
        Relationships: [
          {
            foreignKeyName: 'daily_logs_ipcr_target_id_fkey';
            columns: ['ipcr_target_id'];
            isOneToOne: false;
            referencedRelation: 'ipcr_targets';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'daily_logs_project_id_fkey';
            columns: ['project_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id'];
          },
        ];
      };
      mov_files: {
        Row: MovFile;
        ComputedFields: never;
        Insert: MovFileInsert;
        Update: MovFileUpdate;
        Relationships: [
          {
            foreignKeyName: 'mov_files_daily_log_id_fkey';
            columns: ['daily_log_id'];
            isOneToOne: false;
            referencedRelation: 'daily_logs';
            referencedColumns: ['id'];
          },
        ];
      };
      document_routing: {
        Row: DocumentRouting;
        ComputedFields: never;
        Insert: DocumentRoutingInsert;
        Update: DocumentRoutingUpdate;
        Relationships: [];
      };
      calendar_blocks: {
        Row: CalendarBlock;
        ComputedFields: never;
        Insert: CalendarBlockInsert;
        Update: CalendarBlockUpdate;
        Relationships: [
          {
            foreignKeyName: 'calendar_blocks_project_id_fkey';
            columns: ['project_id'];
            isOneToOne: false;
            referencedRelation: 'projects';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      resolve_login_email: {
        Args: {
          p_username: string;
        };
        Returns: string | null;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
