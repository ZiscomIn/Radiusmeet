# RadiusMeet: working rules (from the user, keep following them)

## Tracking files (project root): keep them updated at the start and end of every task, and whenever an agent's state changes
- `work_done.md`: ONLY new functionality added during our work, mainly items the user approved via ideas.md or questions.md (`[x]` built, `[ ]` approved). No bugs, no pre-existing features, no dev tooling.
- `test.md`: BUGS ONLY (open, then "Fixed"). Never list features or tasks there.
- `questions.md`: ONLY questions still waiting on the user. Format: question, `- **Suggestion:**` (best answer), then an empty `- **Answer:**` line. Also "Tasks for you" (things only the user can do).
- `ideas.md`: ONLY ideas still waiting on the user's decision, each with a suggestion. Never build an idea until the user approves it.
- `resume_notes.md`: the **Task queue** (approved work in order), **Decisions**, the state of running agents, and how to resume.

## When the user answers
- An approved answer or idea becomes a pending task in the resume_notes.md Task queue right away (approved ideas also go in work_done.md as `[ ]`).
- If an answer raises new questions, add them to questions.md (each with a suggestion); queue only the parts that are clearly approved.
- The decision is written under "Decisions" in resume_notes.md, and the item is REMOVED from questions.md / ideas.md.
- Agents pick up the next task from the queue automatically; "Read resume_notes.md and continue" resumes the work.

## Agents must never overlap files
- `e2e-tester`: tests only. Writes only new bugs in "Open bugs" and the "Last run" table in test.md.
- `feature-builder`: builds APPROVED features from the queue; app code, `scripts/e2e/`, config, rules. Writes no tracking files.
- `bug-fixer`: fixes BUGS only; app code, `scripts/e2e/`, config, and the "Fixed" section of test.md.
- Main session: work_done.md, questions.md, ideas.md, resume_notes.md (from the agents' reports).
- After EVERY finished task (feature or bug), run `e2e-tester`: it tests the task AND the linked features that could be affected, plus a full e2e run. Only then start the next task.
- Only one code-editing agent at a time; don't run the tester while the fixer is mid-change.
