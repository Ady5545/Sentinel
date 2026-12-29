# Gravitas -- Task Contract Reference

A task contract is a machine-readable declaration established at the start of any complex task. It defines the mode, objective, acceptance criteria, scope boundaries, and budget profile.

## When to Use

Use a task contract when:
- The task has multiple acceptance criteria
- The allowed write scope should be constrained
- The task must run in a specific mode (plan-only, research, etc.)
- Interruption recovery may be needed

## Schema

{
  "mode": "implement",
  "objective": "add cursor pagination to /posts endpoint",
  "acceptance_criteria": [
    "supports cursor parameter",
    "preserves existing response shape",
    "adds tests covering cursor and edge cases",
    "does not modify authentication"
  ],
  "non_goals": ["do not add offset pagination"],
  "risk": "medium",
  "budget": "balanced",
  "allowed_write_scope": ["src/routes/posts.ts", "tests/posts.test.ts"],
  "verification": "targeted"
}

## Modes

| Mode | Allowed writes | Use when |
|------|:------:|----------|
| answer | None | Pure question answering |
| research | None | Codebase exploration only |
| plan | None | Planning/design work, no implementation |
| review | None | Code review, no changes |
| debug | Limited | Diagnosis + targeted fix |
| implement | Scoped | Standard feature/fix work |
| migration | Confirmed | Schema/data migrations (destructive risk) |
| security-review | None | Security audit only |

Read legacy `plan-only` and `review-only` modes as `plan` and `review`. Use the canonical names in new contracts.

## Action Lock

In read-only modes (answer, research, plan, review, security-review), the executor uses read-only tools. Follow the host's permissions independently of this plan.

## Policy Dimensions

Beyond `risk` / `budget`, contracts may declare explicit policy dimensions
such as action risk, reversibility, uncertainty, blast radius, and verification depth. Record unknowns and base the planning record on the available evidence.

## Acceptance Criteria

Each criterion maps to a required evidence entry in the ledger. Check every criterion before reporting completion.

Write criteria as verifiable outcomes, not process steps:
- GOOD: "returns 400 on invalid cursor"
- BAD: "handle edge cases appropriately"

## Allowed Write Scope

List specific files or directory prefixes. Check each target against this scope before editing.

## Interruption Recovery

Keep the contract and evidence in the active plan workspace. On resume, read the contract and reconcile the ledger with the current checkout.
