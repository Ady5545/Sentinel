---
name: brandkit-gen
description: >-
  Generate premium brand kits, logo concepts, visual identity systems, brand boards, and brand-guidelines presentations. Use when the user requests identity-studio-quality brand imagery or identity-system visuals. Follow the eight-phase workflow: acquire visual references; set brand strategy and identity architecture; compose panels; engineer prompts; review visual output; repair individual panels; and check logo originality. Extract broad texture, layout, and visual direction from references without cloning existing names, logos, symbols, or palettes. Choose from 14 visual modes and six board layouts, including large multi-panel systems. Enforce logo geometry, favicon legibility, mockup quality, and the 25-point pre-flight checklist. Image generation only; does not write code.
---

# Brand-Kit Image Generation

Studio-grade identity system and visual brand board generation pipeline.

## When to Use & Phase Routing

For a new brief, read [Foundations and strategy](references/foundations-and-strategy.md) before choosing a visual direction. Preserve consent and privacy limits throughout.

Identify the current design phase and load specialized references on demand:

1. **Visual Modes & Identity Architecture (Phase 2)**
   - 14 distinct visual modes (Dark Developer, Luxury Editorial, Calm Tech, Bold Neon), logo concept methods, canvas treatments, and palette structures.
   - **Reference File:** Read [visual-modes.md](references/visual-modes.md).

2. **Panel Composition, Layouts & Mockup Blueprints (Phases 3 & 4)**
   - 3x3 Full System boards, 2x3 compressed layouts, Mega Systems (18-21 panels), device mockups, and prompt engineering templates.
   - **Reference File:** Read [composition-and-mockups.md](references/composition-and-mockups.md).

3. **Panel Surgery & Logo Originality Gates (Phases 6 & 7)**
   - Single-panel repairs, Figma compositing, and geometry-divergence audits to prevent reference image cloning.
   - **Reference File:** Read [surgery-and-originality.md](references/surgery-and-originality.md).

4. **Anti-Slop Protocols, 25-Point Checklist & Examples**
   - Quality control across typography, layouts, palettes, and physical reality.
   - **Reference File:** Read [anti-slop-and-checklists.md](references/anti-slop-and-checklists.md).

## Core Universal Invariants
1. **Never Clone Reference Images:** Extract atmosphere, typography, and palette DNA; never replicate client logos or symbols.
2. **Anti-Slop Restraint:** Strict 3-color discipline maximum. No floating 3D glass or generic purple gradients.
3. **Favicon Legibility:** The core mark must remain completely legible down to 16x16 pixels.


## Optional creative direction

CreativeForge may help generate open identity concepts rooted in the actual brand, without overriding approved marks, constraints, reference rights, originality checks or favicon legibility. This specialist retains its image-generation and QA workflow.

**Direct invocation** — route through `AutoForge` once for approval and verification. In an active workflow, do not re-enter AutoForge. Use `AgentForge` only for authorized, supported delegation.