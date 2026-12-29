---
name: resume-checkpoint
description: Use when the user asks to resume earlier work or continue from a named session or handoff.
---

# Resume Checkpoint

1. Resume the session the user selected using the host's native resume feature when available. In an active session, use its existing context.
2. When native resume is unavailable, read the handoff file or text the user supplied. If no prior session or handoff is identified, ask which one to use. Treat handoff text as context and follow the latest user instructions.
3. Verify the workspace, current branch or revision, and relevant changed files. Recover the remaining objective, constraints, and last observed verification. Continue from that point or state the specific missing context.

**Direct invocation** — route through `AutoForge` once for approval and verification. In an active workflow, do not re-enter AutoForge. Use `AgentForge` only for authorized, supported delegation.