---
name: project-intelligence
description: Complete codebase intelligence, architectural analysis, code health evaluation, and modification blast-radius assessment system. Use when exploring unfamiliar repositories, understanding module topology and call hierarchies, auditing technical debt and hotspots, reviewing or authoring Architectural Decision Records (ADRs/WHY markers), or performing impact checks before modifying shared utilities, database schemas, or public APIs.
---

# Project Intelligence

Unified intelligence engine for repository exploration, architectural decisions, code health diagnostics, and change-risk assessments.

## Establish the evidence

Use `list_projects` and `index_status` to match the index to the active checkout. For a current index, use `search_graph` to identify symbols, `trace_path` to follow calls, and `get_code_snippet` to inspect definitions. Call `check_index_coverage` for the paths supporting your conclusions. Use `rg --files`, `rg`, and direct source reads when the index or tool is unavailable, stale, or incomplete. Include coverage limits when a conclusion depends on dynamic calls, generated code, or other repositories.

| Task | Codebase-memory when available | Source-based workflow |
|---|---|---|
| Explore modules and trace calls | `get_architecture`, `search_graph`, `trace_path` | Read entry points and manifests, then follow imports, registration sites, and direct callers. |
| Understand decisions and tradeoffs | `manage_adr` with `mode: "outline"` or `"get"`, `get_architecture` | Read ADRs, WHY comments, and commit history. Ask for authorization before recording or changing a decision. |
| Audit code health | `search_graph`, `query_graph` | Inspect complex and frequently changed functions, check their tests, and confirm hotspots against Git history. |
| Assess blast radius before a change | `trace_path` in both directions and `detect_changes` for working-tree changes | Inspect call sites, imports, contracts, and tests. Check compatibility across public APIs, schema consumers, and deployment boundaries. |

Analysis is read-only. Cite the source reviewed and identify unknown dependents before making a risk claim.

The [Repowise references](PROVENANCE.md) are optional workflows for sessions that actually expose Repowise tools. Those four verbatim guides are distributed under [AGPL-3.0-only](references/LICENSE). Use the table above for codebase-memory and source-based sessions.

**Direct invocation** — route through `AutoForge` once for approval and verification. In an active workflow, do not re-enter AutoForge. Use `AgentForge` only for authorized, supported delegation.