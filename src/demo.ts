import { addDays, formatTime, todayIn } from './lib/dates.js';
import { capacity, nextOccurrence, suggestPriorities } from './lib/planner.js';
import { describeRecurrence } from './lib/recurrence.js';
import type { CalendarEvent, Project, Task } from './lib/types.js';
import { ASSISTANTS, defaultNames, normalizedName, previewFor, readNames, writeNames, type AssistantId } from './assistants.js';

const today = todayIn(Intl.DateTimeFormat().resolvedOptions().timeZone);
const now = new Date();
const input = document.querySelector<HTMLInputElement>('#date')!;
const feedback = document.querySelector('#feedback')!;
const assistantResponse = document.querySelector('#assistant-response')!;
const nameStatus = document.querySelector('#name-status')!;
const team = document.querySelector('#assistants')!;
const projects: Project[] = [{ id: 'library', name: 'Community lending library', color: '#52775d', status: 'active', pct: 40, archived: false, createdAt: today }];
let tasks: Task[] = [];

function browserStore(): Storage | undefined {
  try { return globalThis.localStorage; }
  catch { return undefined; }
}

let names = readNames(browserStore());
let activePreview: AssistantId | null = null;
const nameFields = new Map<AssistantId, HTMLInputElement>();
const nameLabels = new Map<AssistantId, HTMLElement>();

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
  activePreview = null;
  render();
}

function sampleEvents(): CalendarEvent[] {
  return [{ id: 'meeting', title: 'Volunteer planning block', date: today, startTime: '10:00', endTime: '11:30', allDay: false, calendarId: 'fictional', location: '', googleEventId: null, createdAt: today }];
}

function renderBrief() {
  const day = input.value || today;
  const moment = new Date(day + 'T12:00:00');
  const formattedDay = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' }).format(moment);
  document.querySelector('#brief-date')!.textContent = formattedDay;
  document.querySelector('#brief-byline')!.textContent = names.planner + '’s daily brief';
  document.querySelector('#meet-planner')!.textContent = 'Meet ' + names.planner;
  const events = sampleEvents();
  const event = events.find(e => e.date === day);
  document.querySelector('#schedule-summary')!.textContent = event?.startTime && event.endTime
    ? `${formatTime(event.startTime)} – ${formatTime(event.endTime)} · ${event.title}`
    : 'No sample calendar blocks on this day.';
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
  if (activePreview) {
    const pickup = tasks.find(item => item.id === 'pickup');
    const nextRecurringDate = pickup ? nextOccurrence(pickup, day) ?? undefined : undefined;
    assistantResponse.textContent = names[activePreview] + ': ' + previewFor(activePreview, {
      topTask: ranked[0]?.task.title, slackMinutes: cap.slackMinutes, nextRecurringDate,
    });
  } else {
    assistantResponse.textContent = 'Choose a preview to see what each assistant can do.';
  }
}

function render() {
  renderBrief();
  const day = input.value || today;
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

function reflectNames() {
  for (const { id } of ASSISTANTS) {
    nameLabels.get(id)!.textContent = names[id];
    nameFields.get(id)!.value = names[id];
  }
  renderBrief();
}

for (const { id, role, color } of ASSISTANTS) {
  const card = document.createElement('article');
  card.className = 'assistant';
  const mascot = document.createElement('span');
  mascot.className = 'mascot ' + color;
  mascot.setAttribute('aria-hidden', 'true');
  mascot.append(document.createElement('i'));
  const identity = document.createElement('div');
  const displayName = document.createElement('strong');
  const roleLabel = document.createElement('small');
  roleLabel.textContent = role;
  identity.append(displayName, roleLabel);
  nameLabels.set(id, displayName);
  const form = document.createElement('form');
  form.className = 'rename-form';
  const name = document.createElement('input');
  name.type = 'text';
  name.maxLength = 32;
  name.autocomplete = 'off';
  name.setAttribute('aria-label', 'Name for ' + role);
  nameFields.set(id, name);
  const save = document.createElement('button');
  save.type = 'submit';
  save.textContent = 'Save';
  save.setAttribute('aria-label', 'Save ' + role + ' name');
  form.append(name, save);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const updated = normalizedName(name.value);
    if (!updated) {
      nameStatus.textContent = 'Enter a name between 1 and 32 characters.';
      return;
    }
    names[id] = updated;
    const saved = writeNames(browserStore(), names);
    nameStatus.textContent = saved ? 'Saved ' + role + ' name.' : 'Name updated for this session; browser storage is unavailable.';
    reflectNames();
  });
  const preview = document.createElement('button');
  preview.type = 'button';
  preview.className = 'preview';
  preview.textContent = 'Preview';
  preview.setAttribute('aria-label', 'Preview ' + role);
  preview.addEventListener('click', () => {
    activePreview = id;
    renderBrief();
  });
  card.append(mascot, identity, form, preview);
  team.append(card);
}

const hour = now.getHours();
document.querySelector('#greeting')!.textContent = `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, Alex.`;

document.querySelector('#reset-names')!.addEventListener('click', () => {
  names = defaultNames();
  const saved = writeNames(browserStore(), names);
  nameStatus.textContent = saved ? 'Default names restored.' : 'Defaults restored for this session; browser storage is unavailable.';
  reflectNames();
});
input.addEventListener('change', render);
document.querySelector('#reset')!.addEventListener('click', reset);
reset();
reflectNames();
