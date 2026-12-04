// Deterministic planning rules. No network. Used by the Today screen, the assistant and the
// scheduled WhatsApp messages, so all three agree about what matters today.

import { addDays, daysBetween, toMinutes, weekdayOf } from './dates.js';
import { nextRecurrence } from './recurrence.js';
import type { CalendarEvent, ExternalEvent, ISODate, Settings, Task, WorkspaceState } from './types.js';

export interface PlannerSettings {
  workdayStart: string;
  workdayEnd: string;
  /** Workdays, 0 = Sunday. */
  workdays: number[];
  /** Minutes a task takes when we don't know better. */
  defaultTaskMinutes: number;
}

export const DEFAULT_PLANNER_SETTINGS: PlannerSettings = {
  workdayStart: '08:00',
  workdayEnd: '18:00',
  workdays: [1, 2, 3, 4, 5],
  defaultTaskMinutes: 45,
};

export function plannerSettingsFrom(s: Settings): PlannerSettings {
  return { ...DEFAULT_PLANNER_SETTINGS, workdayStart: s.workdayStart, workdayEnd: s.workdayEnd };
}

type AnyEvent = Pick<CalendarEvent | ExternalEvent, 'date' | 'startTime' | 'endTime' | 'allDay' | 'title'>;

export function activeProjectIds(state: Pick<WorkspaceState, 'projects'>): Set<string> {
  return new Set(state.projects.filter((p) => !p.archived).map((p) => p.id));
}

/** A task belongs to active work if it has no project or at least one active project. */
function inActiveWork(task: Task, active: Set<string>): boolean {
  return task.projectIds.length === 0 || task.projectIds.some((id) => active.has(id));
}

/** Open tasks for today: planned today or earlier, or due today or earlier. Done-today tasks included. */
export function tasksForToday(tasks: Task[], today: ISODate): Task[] {
  return tasks.filter((t) => {
    if (t.done) return (t.completedAt ?? '').slice(0, 10) === today || t.scheduledFor === today;
    return (t.scheduledFor !== null && t.scheduledFor <= today) || (t.dueDate !== null && t.dueDate <= today);
  });
}

export interface Suggestion {
  task: Task;
  score: number;
  reason: string;
}

/**
 * Rank open tasks for today. Skips tasks whose projects are all archived and tasks planned
 * for a later day; each task counts once even if it is both planned and due today.
 */
export function suggestPriorities(state: Pick<WorkspaceState, 'tasks' | 'projects'>, today: ISODate, limit = 3): Suggestion[] {
  const active = activeProjectIds(state);
  const out: Suggestion[] = [];
  for (const t of state.tasks) {
    if (t.done || !inActiveWork(t, active)) continue;
    if (t.scheduledFor && t.scheduledFor > today) continue;
    let score = 0;
    let reason = '';
    if (t.dueDate) {
      const d = daysBetween(today, t.dueDate);
      if (d < 0) [score, reason] = [120 + Math.min(-d, 10), `Overdue since ${t.dueDate}`];
      else if (d === 0) [score, reason] = [80, 'Due today'];
      else if (d <= 2) [score, reason] = [50 - d * 5, d === 1 ? 'Due tomorrow' : 'Due in 2 days'];
    }
    if (t.isPriority) {
      score += 40;
      reason ||= 'Marked priority';
    }
    if (t.scheduledFor && t.scheduledFor <= today) {
      score += t.scheduledFor < today ? 30 : 25;
      reason ||= t.scheduledFor < today ? 'Carried over' : 'Planned for today';
    }
    score += Math.min(t.deferCount, 5) * 4;
    if (t.deferCount >= 2 && !reason) reason = `Pushed ${t.deferCount} times`;
    if (score <= 0) continue;
    out.push({ task: t, score, reason });
  }
  return out.sort((a, b) => b.score - a.score || a.task.createdAt.localeCompare(b.task.createdAt)).slice(0, limit);
}

/** Minutes of meetings on a day inside the workday. All-day events don't consume time. */
export function busyMinutes(events: AnyEvent[], date: ISODate, ps: PlannerSettings): number {
  const ws = toMinutes(ps.workdayStart);
  const we = toMinutes(ps.workdayEnd);
  let total = 0;
  for (const e of events) {
    if (e.date !== date || e.allDay || !e.startTime) continue;
    const s = Math.max(ws, toMinutes(e.startTime));
    const end = Math.min(we, e.endTime ? toMinutes(e.endTime) : toMinutes(e.startTime) + 60);
    if (end > s) total += end - s;
  }
  return total;
}

export interface DayCapacity {
  date: ISODate;
  freeMinutes: number;
  plannedMinutes: number;
  /** Free minutes left after planned tasks. */
  slackMinutes: number;
}

export function capacity(state: Pick<WorkspaceState, 'tasks'>, events: AnyEvent[], date: ISODate, ps: PlannerSettings = DEFAULT_PLANNER_SETTINGS): DayCapacity {
  const workday = toMinutes(ps.workdayEnd) - toMinutes(ps.workdayStart);
  const freeMinutes = Math.max(0, workday - busyMinutes(events, date, ps));
  const planned = state.tasks.filter((t) => !t.done && t.scheduledFor === date).length * ps.defaultTaskMinutes;
  return { date, freeMinutes, plannedMinutes: planned, slackMinutes: freeMinutes - planned };
}

/**
 * The best upcoming workday for a task: the soonest day (after `today`) with room,
 * never after the task's due date when it has one.
 */
export function bestDayFor(task: Task, state: Pick<WorkspaceState, 'tasks'>, events: AnyEvent[], today: ISODate, ps: PlannerSettings = DEFAULT_PLANNER_SETTINGS, extraLoad: Map<ISODate, number> = new Map()): ISODate {
  let fallback: ISODate | null = null;
  for (let i = 1; i <= 14; i++) {
    const day = addDays(today, i);
    if (!ps.workdays.includes(weekdayOf(day))) continue;
    fallback ??= day;
    if (task.dueDate && day > task.dueDate) break;
    const cap = capacity(state, events, day, ps);
    const slack = cap.slackMinutes - (extraLoad.get(day) ?? 0) * ps.defaultTaskMinutes;
    if (slack >= ps.defaultTaskMinutes) return day;
  }
  return fallback ?? addDays(today, 1);
}

/** Open tasks with no planned day (the backlog), oldest first. */
export function backlog(state: Pick<WorkspaceState, 'tasks' | 'projects'>): Task[] {
  const active = activeProjectIds(state);
  return state.tasks
    .filter((t) => !t.done && !t.scheduledFor && inActiveWork(t, active))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Next date a recurring task should appear after being completed on `from`. */
export function nextOccurrence(task: Task, from: ISODate): ISODate | null {
  if (!task.recurrence) return null;
  const base = task.scheduledFor && task.scheduledFor > from ? task.scheduledFor : from;
  return nextRecurrence(base, task.recurrence);
}
