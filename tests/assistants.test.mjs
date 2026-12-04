import assert from 'node:assert/strict';
import test from 'node:test';
import { ASSISTANTS, NAMES_KEY, defaultNames, normalizedName, previewFor, readNames, writeNames } from '../dist/assistants.js';

test('exactly three assistant roles have stable ids and defaults', () => {
  assert.deepEqual(ASSISTANTS.map(({id, role}) => [id, role]), [['planner', 'Daily Planner'], ['learning', 'Learning Coach'], ['routines', 'Routines Coach']]);
  assert.deepEqual(defaultNames(), { planner: 'Eden', learning: 'Theo', routines: 'Haven' });
});
test('names trim whitespace and reject blank or overlong inputs', () => {
  assert.equal(normalizedName('  Sol  '), 'Sol');
  assert.equal(normalizedName('  '), null);
  assert.equal(normalizedName('a'.repeat(33)), null);
  assert.equal(normalizedName('  ' + 'a'.repeat(32) + '  '), 'a'.repeat(32));
});
test('renamed names persist and resetting restores defaults; extra keys are ignored', () => {
  const data = new Map();
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) };
  assert.equal(writeNames(storage, { ...defaultNames(), planner: 'Sol' }), true);
  assert.deepEqual(readNames(storage), { planner: 'Sol', learning: 'Theo', routines: 'Haven' });
  storage.setItem(NAMES_KEY, '{"planner":"Sol","learning":"  ","unused":"Other"}');
  assert.deepEqual(readNames(storage), { planner: 'Sol', learning: 'Theo', routines: 'Haven' });
  writeNames(storage, defaultNames());
  assert.deepEqual(readNames(storage), defaultNames());
});
test('corrupt or unavailable storage degrades to session defaults', () => {
  assert.deepEqual(readNames({getItem: () => 'oops'}), defaultNames());
  assert.deepEqual(readNames({getItem: () => { throw new Error('blocked'); }}), defaultNames());
  assert.equal(writeNames(undefined, defaultNames()), false);
  assert.equal(writeNames({setItem: () => { throw new Error('blocked'); }}, defaultNames()), false);
});
test('previews serve different local roles with no external service', () => {
  const context = { topTask: 'Book inventory', slackMinutes: 45, nextRecurringDate: '2026-12-11' };
  assert.match(previewFor('planner', context), /Book inventory.*45 unallocated/);
  assert.match(previewFor('learning', context), /explain it without notes/);
  assert.match(previewFor('routines', context), /2026-12-11/);
});
