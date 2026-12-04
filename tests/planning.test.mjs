import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capacity, nextOccurrence, suggestPriorities } from '../dist/lib/planner.js';
import { nextRecurrence } from '../dist/lib/recurrence.js';

const date = '2026-12-04';
const task = (id, fields = {}) => ({ id, title: id, projectIds: [], done: false, completedAt: null, scheduledFor: date, dueDate: null, isPriority: false, deferCount: 0, createdAt: date, ...fields });

test('overdue work ranks first; tasks scheduled for later are not pulled forward', () => {
  const tasks = [task('flagged', { isPriority: true }), task('late', { dueDate: '2026-12-03' }), task('future', { scheduledFor: '2026-12-07', isPriority: true })];
  assert.deepEqual(suggestPriorities({ tasks, projects: [] }, date).map(x => x.task.id), ['late', 'flagged']);
});
test('calendar time is clipped to the workday before subtracting task load', () => {
  const result = capacity({ tasks: [task('planned')] }, [{ title: 'Morning block', date, startTime: '07:30', endTime: '09:00', allDay: false }], date);
  assert.deepEqual(result, { date, freeMinutes: 540, plannedMinutes: 45, slackMinutes: 495 });
});
test('weekday recurrence skips the weekend and month-end recurrence clamps', () => {
  assert.equal(nextOccurrence(task('daily check', { recurrence: { freq: 'weekdays' } }), date), '2026-12-07');
  assert.equal(nextRecurrence('2024-01-31', { freq: 'monthly' }), '2024-02-29');
});
