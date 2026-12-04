# Personal OS

A portfolio edition of my personal stewardship app. This local demo uses the original TypeScript planning rules to rank tasks, estimate daily capacity, and calculate recurring dates. All tasks, names, and calendar blocks in the screenshot are fictional.

## Screenshot

![Personal OS dashboard with three assistants, editable names, and a fictional workspace](docs/screenshots/assistant-settings.jpg)

## Try it

With Node.js 22+ and Python 3:

```sh
npm ci
npm test
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://localhost:8000). Change the planning date or complete a recurring task to see the planning engine at work.

### Three assistants

| Default name | Role |
| --- | --- |
| [Eden](docs/assistants/eden.md) | Daily Planner |
| [Theo](docs/assistants/theo.md) | Learning Coach |
| [Haven](docs/assistants/haven.md) | Routines Coach |

Edit a name and select **Save**. Custom names stay in this browser and do not change the role. **Reset names** puts the default names back. **Preview** shows what each role can help with through a local example, not a live AI response.

## What to review

- `src/lib/planner.ts` and `src/lib/recurrence.ts`: the original priority, capacity, and recurrence logic.
- `src/assistants.ts`: the three assistant roles and local name preferences.
- `tests/`: planning and assistant behavior tests.

The demo does not connect to a calendar, messaging service, or AI provider. Sample task changes reset on reload; assistant names are the only saved preferences. Capacity assumes 45 minutes per task and does not deduplicate overlapping calendar blocks.
