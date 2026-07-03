// Row types for the tables added in 0002_tasks_calendar.sql. Kept by hand
// (no codegen yet) — update alongside the migrations.

export type CalendarSource = "local" | "google";

export type TaskStatus = "open" | "done";

export interface CalendarEvent {
  id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  location: string | null;
  notes: string | null;
  source: CalendarSource;
  external_uid: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: string;
  profile_id: string | null;
  full_name: string;
  role_title: string | null;
  emails: string[];
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Task {
  id: string;
  member_id: string;
  title: string;
  status: TaskStatus;
  due_date: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CalendarFeed {
  user_id: string;
  feed_token: string;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CalendarImport {
  id: string;
  url: string;
  label: string | null;
  last_synced_at: string | null;
  created_by: string | null;
  created_at: string;
}
