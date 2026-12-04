# Personal OS · Planning Engine

A portfolio edition of the planning engine I built for Personal OS, my personal stewardship app. It keeps the original TypeScript rules for ranking work, estimating capacity and calculating recurring dates. A small browser demo lets you try those rules with entirely fictional tasks and calendar blocks.

## Screenshots

The original Personal OS dashboard design, running locally with a fictional profile, schedule, and tasks. The runnable code in this repository is the smaller planning-engine demo, not the full dashboard.

![Original Personal OS dashboard with the sidebar, Eden’s morning brief, and a fictional schedule and task list](docs/screenshots/design-preview.jpg)

## Try it

Install Node.js 22+ and Python 3, then run:

```sh
npm ci
npm test
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://localhost:8000). Change the demo date to see how urgency changes. Mark a repeating task done to see its next date. Reset restores the example.

## What to review

- `src/lib/planner.ts`: ranks work using due dates, explicit priority and previously deferred tasks, and estimates available workday capacity.
- `src/lib/recurrence.ts`: handles weekdays, monthly month-end behavior and custom intervals.
- `src/demo.ts`: a small UI adapter for the original engine, with synthetic data and no external services.
- `tests/planning.test.mjs`: checks priority ordering, recurrence and capacity.

This is a standalone slice, not the private app or an AI assistant demo. Changes are temporary and reset on reload. It does not connect to calendars, databases or messaging. Capacity assumes 45 minutes per task and does not deduplicate overlapping calendar blocks.
