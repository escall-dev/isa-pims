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

export interface Project {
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
}

export interface ProjectInsert {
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
}

export interface ProjectUpdate {
  title?: string;
  system_code?: string;
  status?: ProjectStatus;
  priority?: ProjectPriority;
  start_date?: string | null;
  target_end_date?: string | null;
  updated_at?: string;
}

export interface ProjectMilestone {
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
}

export interface ProjectMilestoneInsert {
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
}

export interface ProjectMilestoneUpdate {
  project_id?: string;
  title?: string;
  milestone_type?: MilestoneType;
  due_date?: string | null;
  completed_at?: string | null;
  status?: MilestoneStatus;
  updated_at?: string;
}

export interface IpcrTarget {
  id: string;
  user_id: string;
  semester_label: string;
  mfo_category: string;
  target_description: string;
  target_count: number;
  current_count: number;
  created_at: string;
  updated_at: string;
}

export interface IpcrTargetInsert {
  id?: string;
  user_id?: string;
  semester_label: string;
  mfo_category: string;
  target_description: string;
  target_count?: number;
  current_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface IpcrTargetUpdate {
  semester_label?: string;
  mfo_category?: string;
  target_description?: string;
  target_count?: number;
  current_count?: number;
  updated_at?: string;
}

export interface DailyLog {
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
}

export interface DailyLogInsert {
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
}

export interface DailyLogUpdate {
  project_id?: string | null;
  ipcr_target_id?: string | null;
  log_date?: string;
  raw_note?: string;
  formal_output?: string | null;
  cutoff_period?: CutoffPeriod;
  updated_at?: string;
}

export interface MovFile {
  id: string;
  user_id: string;
  daily_log_id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  created_at: string;
}

export interface MovFileInsert {
  id?: string;
  user_id?: string;
  daily_log_id: string;
  storage_path: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  created_at?: string;
}

export interface MovFileUpdate {
  file_name?: string;
}

export interface DocumentRouting {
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
}

export interface DocumentRoutingInsert {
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
}

export interface DocumentRoutingUpdate {
  control_number?: string;
  subject?: string;
  document_type?: DocumentType;
  date_received?: string;
  due_date?: string | null;
  pending_signatory?: string | null;
  status?: DocumentRoutingStatus;
  remarks?: string | null;
  updated_at?: string;
}

export interface CalendarBlock {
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
}

export interface CalendarBlockInsert {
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
}

export interface CalendarBlockUpdate {
  external_event_id?: string | null;
  title?: string;
  start_time?: string;
  end_time?: string;
  source_type?: CalendarSourceType;
  project_id?: string | null;
  synced_at?: string | null;
  updated_at?: string;
}

export interface Database {
  public: {
    Tables: {
      projects: {
        Row: Project;
        Insert: ProjectInsert;
        Update: ProjectUpdate;
        Relationships: [];
      };
      project_milestones: {
        Row: ProjectMilestone;
        Insert: ProjectMilestoneInsert;
        Update: ProjectMilestoneUpdate;
        Relationships: [];
      };
      ipcr_targets: {
        Row: IpcrTarget;
        Insert: IpcrTargetInsert;
        Update: IpcrTargetUpdate;
        Relationships: [];
      };
      daily_logs: {
        Row: DailyLog;
        Insert: DailyLogInsert;
        Update: DailyLogUpdate;
        Relationships: [];
      };
      mov_files: {
        Row: MovFile;
        Insert: MovFileInsert;
        Update: MovFileUpdate;
        Relationships: [];
      };
      document_routing: {
        Row: DocumentRouting;
        Insert: DocumentRoutingInsert;
        Update: DocumentRoutingUpdate;
        Relationships: [];
      };
      calendar_blocks: {
        Row: CalendarBlock;
        Insert: CalendarBlockInsert;
        Update: CalendarBlockUpdate;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
