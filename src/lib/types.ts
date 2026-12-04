// Shared data shapes for the app, the assistant, and the server.
// Field names map 1:1 to snake_case columns in supabase/migrations (see src/data/mapping.ts).

export type ID = string;
/** Calendar date in the owner's time zone, `YYYY-MM-DD`. */
export type ISODate = string;
/** Wall-clock time, `HH:MM` (24h). */
export type HHMM = string;

export type TaskPeriod = 'morning' | 'day' | 'evening' | 'anytime';

export interface Recurrence {
  /** `daily`, `weekdays`, `weekly` (same weekday), `monthly` (same day of month), or `custom`. */
  freq: 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'custom';
  /** Custom only: every N days/weeks/months… */
  every?: number;
  unit?: 'day' | 'week' | 'month';
  /** …and for weeks, on these weekdays (0 = Sunday). */
  weekdays?: number[];
}

export interface Project {
  id: ID;
  name: string;
  color: string;
  status: string;
  pct: number;
  archived: boolean;
  createdAt: string;
  /** Free-form project notes (Stewardship's Notes box). */
  notes?: string;
  /** One-off important dates for the project. */
  keyDates?: { date: ISODate; label: string }[];
}

export interface Task {
  id: ID;
  title: string;
  done: boolean;
  completedAt: string | null;
  projectIds: ID[];
  period: TaskPeriod;
  /** The day she plans to do it. Null = backlog. */
  scheduledFor: ISODate | null;
  dueDate: ISODate | null;
  isPriority: boolean;
  details: string;
  /** How many times it has been pushed to a later day. */
  deferCount: number;
  recurrence: Recurrence | null;
  createdAt: string;
}

export interface Person {
  id: ID;
  name: string;
  role: string;
  color: string;
  createdAt: string;
}

export interface Commitment {
  id: ID;
  title: string;
  personId: ID | null;
  done: boolean;
  completedAt: string | null;
  dueDate: ISODate | null;
  createdAt: string;
  /** The project it belongs to, if any. */
  projectId?: ID | null;
}

/** Quarter priorities shown in the Quarter view. */
export interface Goal {
  id: ID;
  title: string;
  /** e.g. `2026-Q4` */
  quarter: string;
  done: boolean;
  createdAt: string;
}

export interface CalendarEvent {
  id: ID;
  title: string;
  date: ISODate;
  startTime: HHMM | null;
  endTime: HHMM | null;
  allDay: boolean;
  calendarId: ID;
  location: string;
  /** Set when the event is mirrored to her primary Google Calendar (D8). */
  googleEventId: string | null;
  createdAt: string;
}

/** A Google event fetched live (never stored). */
export interface ExternalEvent {
  id: string;
  title: string;
  date: ISODate;
  startTime: HHMM | null;
  endTime: HHMM | null;
  allDay: boolean;
  calendarId: string;
  calendarName: string;
  color: string;
  readOnly: boolean;
  location: string;
}

export interface CalendarSource {
  id: ID;
  name: string;
  color: string;
  account: string;
  enabled: boolean;
  kind: 'local' | 'google';
  /** True when Google grants reader/free-busy access rather than writer/owner access. */
  readOnly: boolean;
}

export interface WaterEntry {
  /** Same as `date`. */
  id: ISODate;
  date: ISODate;
  cups: number;
}

export interface FocusSession {
  id: ID;
  label: string;
  minutes: number;
  startedAt: string;
  completedAt: string | null;
}

export interface Settings {
  displayName: string;
  timezone: string;
  workdayStart: HHMM;
  workdayEnd: HHMM;
  waterGoal: number;
  morningAt: HHMM;
  nudgeAt: HHMM;
  eveningAt: HHMM;
  /** Days that get scheduled messages, 0 = Sunday … 6 = Saturday. */
  messageDays: number[];
  /** Send the Saturday morning summary only when there are events that day (D10). */
  saturdayOnlyIfEvents: boolean;
  messagesPausedUntil: ISODate | null;
  whatsappNumber: string;
  /** Also create events added in the app on her Google Calendar (D8). */
  mirrorEventsToGoogle: boolean;
  focusLabel: string;
  focusSub: string;
}

/** Life Maintenance: what she plans to eat each day of this week. id = day name. */
export interface Meal {
  id: string;
  day: string;
  title: string;
}

export interface Grocery {
  id: ID;
  item: string;
  /** Estimated cost in cents. */
  cost: number;
  checked: boolean;
}

export interface Trip {
  id: ID;
  title: string;
  destination: string;
  dates: string;
  status: string;
}

/** Yearly dates worth remembering (birthdays, anniversaries). */
export interface YearlyDate {
  id: ID;
  label: string;
  /** MM-DD */
  monthDay: string;
}

export interface WorkspaceState {
  tasks: Task[];
  projects: Project[];
  people: Person[];
  commitments: Commitment[];
  goals: Goal[];
  events: CalendarEvent[];
  calendars: CalendarSource[];
  water: WaterEntry[];
  focusSessions: FocusSession[];
  meals: Meal[];
  groceries: Grocery[];
  trips: Trip[];
  yearlyDates: YearlyDate[];
  settings: Settings;
}

/** Collections that are arrays of `{ id }` rows. */
export type CollectionKey = Exclude<keyof WorkspaceState, 'settings'>;

export const COLLECTIONS: CollectionKey[] = [
  'tasks',
  'projects',
  'people',
  'commitments',
  'goals',
  'events',
  'calendars',
  'water',
  'focusSessions',
  'meals',
  'groceries',
  'trips',
  'yearlyDates',
];
