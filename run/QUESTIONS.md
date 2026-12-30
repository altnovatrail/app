# QUESTIONS.md — questions to the author of `app`

Table 3 of [RUN.md](../RUN.md): the author's open questions that tasks leave.

- Never read whole: take the rows the task and its sections name — `grep -n '^| В64 ' run/QUESTIONS.md`.
- A row is a question a task leaves open (RUN.md rule 9). Record the author's answer where it belongs — the task, a document or [DEBT.md](DEBT.md) — and delete the row.
- A row whose question opens with the mark «For spec's registers» is for `spec`: its session finds it on `main`. It leaves once `spec` has recorded it: the task that rests on it names its number.

## Table 3. Questions to the author

Numbers are not reused: next — В83.

| ID | Question | From | Options | Recommendation |
|---|---|---|---|---|
| В82 | The tab «Skills» of the cognitive map before the first task is solved: a profile with modules connected and no solved task sees the head of the table — the ability, the four steps and the skills — with no row under it and no word of why, since an area with no task is not shown (`src/cognitive/AbilityProfile.tsx`). The mockup draws a card with words only for no subject connected (`cog-empty`) and for subjects that have no skills (`cog-none`), not for this. Seen on an iPad in the walk of a new profile, and the site shows the same. What should stand there? | T1323 of spec's E13 | (a) A card as in `cog-none` in place of the empty table: «No tasks solved yet. Each skill's level appears here after its first tasks», with a button to the tasks; (b) the areas of the connected modules at once, at the first step with 0 tasks; (c) as now | (a): it says what to do next and invents no level; the state goes to the mockup in `spec` first |
