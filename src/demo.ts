import { addDays, todayIn } from './lib/dates.js';
import { capacity, nextOccurrence, suggestPriorities } from './lib/planner.js';
import { describeRecurrence } from './lib/recurrence.js';
import type { CalendarEvent, Project, Task } from './lib/types.js';

const today = todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone);
const input = document.querySelector<HTMLInputElement>('#date')!;
const feedback = document.querySelector('#feedback')!;
const projects: Project[] = [{ id: 'library', name: 'Community lending library', color: '#52775d', status: 'active', pct: 40, archived: false, createdAt: today }];
let tasks: Task[] = [];

function task(id: string, title: string, fields: Partial<Task> = {}): Task {
  return { id, title, done: false, completedAt: null, projectIds: ['library'], period: 'day', scheduledFor: today, dueDate: null, isPriority: false, details: '', deferCount: 0, recurrence: null, createdAt: today, ...fields };
}
function reset() {
  tasks = [
    task('inventory', 'Send the updated book inventory', { dueDate: addDays(today, -1) }),
    task('posters', 'Approve the reading night poster', { isPriority: true, dueDate: today }),
    task('pickup', 'Confirm this week’s book pickup', { recurrence: { freq: 'weekly' }, dueDate: addDays(today, 2) }),
    task('notes', 'Outline next month’s volunteer notes', { scheduledFor: null }),
  ];
  input.value = today;
  feedback.textContent = '';
  render();
}
function render() {
  const day = input.value || today;
  const events: CalendarEvent[] = [{ id: 'meeting', title: 'Volunteer planning block', date: today, startTime: '10:00', endTime: '11:30', allDay: false, calendarId: 'fictional', location: '', googleEventId: null, createdAt: today }];
  const state = { tasks, projects };
  const cap = capacity(state, events, day);
  document.querySelector('#capacity')!.textContent = `${cap.freeMinutes} min available · ${cap.plannedMinutes} min planned · ${cap.slackMinutes} min remaining`;
  const priorities = document.querySelector('#priorities')!;
  priorities.replaceChildren();
  const ranked = suggestPriorities(state, day);
  for (const { task, reason } of ranked) {
    const item = document.createElement('li');
    item.textContent = `${task.title}: ${reason}`;
    priorities.append(item);
  }
  if (!ranked.length) {
    const item = document.createElement('li');
    item.textContent = 'No urgent or scheduled tasks on this day.';
    priorities.append(item);
  }
  const list = document.querySelector('#tasks')!;
  list.replaceChildren();
  for (const item of tasks) {
    const row = document.createElement('li');
    const repeat = describeRecurrence(item.recurrence);
    row.textContent = `${item.title}${repeat ? ' · ' + repeat : ''}${item.scheduledFor ? ' · ' + item.scheduledFor : ' · Backlog'}`;
    if (item.done) row.append(' · Done');
    else {
      const done = document.createElement('button');
      done.textContent = 'Complete';
      done.setAttribute('aria-label', 'Complete: ' + item.title);
      done.addEventListener('click', () => {
        const next = nextOccurrence(item, day);
        if (next) {
          item.scheduledFor = next;
          item.dueDate = null;
        } else {
          item.done = true;
          item.completedAt = day;
        }
        feedback.textContent = next ? `Completed this occurrence. Next on ${next}.` : `Completed: ${item.title}.`;
        render();
      });
      row.append(done);
    }
    list.append(row);
  }
}
input.addEventListener('change', render);
document.querySelector('#reset')!.addEventListener('click', reset);
reset();
