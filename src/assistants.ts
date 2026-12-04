export const ASSISTANTS = [
  { id: 'planner', defaultName: 'Eden', role: 'Daily Planner', color: 'blue' },
  { id: 'learning', defaultName: 'Theo', role: 'Learning Coach', color: 'gold' },
  { id: 'routines', defaultName: 'Haven', role: 'Routines Coach', color: 'green' },
] as const;

export type AssistantId = (typeof ASSISTANTS)[number]['id'];
export type AssistantNames = Record<AssistantId, string>;
export const MAX_NAME_LENGTH = 32;
export const NAMES_KEY = 'personal-os.assistant-names.v1';

export function normalizedName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.trim();
  return name.length > 0 && name.length <= MAX_NAME_LENGTH ? name : null;
}

export function defaultNames(): AssistantNames {
  return { planner: 'Eden', learning: 'Theo', routines: 'Haven' };
}

export function readNames(storage: Pick<Storage, 'getItem'> | undefined): AssistantNames {
  const defaults = defaultNames();
  try {
    const raw: unknown = JSON.parse(storage?.getItem(NAMES_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return defaults;
    const saved = raw as Record<string, unknown>;
    for (const { id } of ASSISTANTS) defaults[id] = normalizedName(saved[id]) ?? defaults[id];
  } catch { /* invalid JSON or unavailable storage: keep defaults */ }
  return defaults;
}

export function writeNames(storage: Pick<Storage, 'setItem'> | undefined, names: AssistantNames): boolean {
  if (!storage) return false;
  try {
    storage.setItem(NAMES_KEY, JSON.stringify(names));
    return true;
  } catch { return false; }
}

type PreviewContext = {
  topTask?: string;
  slackMinutes: number;
  nextRecurringDate?: string;
};

export function previewFor(id: AssistantId, context: PreviewContext): string {
  if (id === 'planner') {
    return context.topTask
      ? `Start with “${context.topTask}.” You have ${Math.max(0, context.slackMinutes)} unallocated minutes on this planning day.`
      : 'Nothing urgent is scheduled for this day. Pick one backlog task or leave some room unplanned.';
  }
  if (id === 'learning') return 'Turn the next library work session into practice: read one example, explain it without notes, then write a question to revisit tomorrow.';
  return context.nextRecurringDate
    ? `The sample book-pickup routine next comes due on ${context.nextRecurringDate}. Leave a small reminder on the day before.`
    : 'For a repeatable habit, pick a cue you already have and make the first step small.';
}
