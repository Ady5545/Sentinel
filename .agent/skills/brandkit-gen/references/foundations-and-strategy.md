# Foundations and strategy

Adapted from Yu-369/VibeCurb. Apply only within the approved brief. Ask before external searches, uploads or generation. Use supplied references when available.

## Phase 0: Visual Reference Acquisition

The single biggest quality lever in brand-kit generation is a **visual reference image.** Text-only prompts consistently produce generic output. A high-quality reference image from a real studio (Pentagram, Collins, Base Design, or Behance case studies) anchors the AI model to a specific quality bar and aesthetic DNA.

### → Step 1: Ask for a Reference Image

If the user has NOT provided a reference image, ask:

> *"Do you have a brand board, moodboard, or visual identity you admire? Attach it as an image - I'll extract its visual DNA (texture, layout rhythm, color logic, typography contrast) and build your board at the same quality bar without copying the source."*

If the user skips or declines, proceed to Phase 1 without a reference. The rest of the pipeline works without it - Phase 0 is an accelerator, not a requirement.

### → Step 2: Analyze the Reference Image

When the user provides a reference, analyze it for these DNA strands:

| DNA Strand | What to extract |
|---|---|
| **Surface Treatment** | What is the background material? Risograph grain, airbrush diffusion, clean paper, dark matte, gradient mesh, halftone dot pattern, film grain |
| **Layout Formula** | How are panels arranged? Floating cards on canvas, edge-to-edge tiles, mixed full-bleed + framed, asymmetric bento |
| **Card/Panel Structure** | Are panels flat rectangles, floating rounded cards with margins, outlined frames, or overlapping layers? What is the relationship between card and canvas? |
| **Color Architecture** | What is the dominant/accent split? How many hues? Is it monochromatic + one accent, duotone, triadic, analogous? What specific hex range? |
| **Typography Contrast** | What is the type scale? Editorial serif + grotesque sans? Monospace + display? What is the ratio of heading to label? |
| **Illustration Style** | Isometric 3D, flat vector, photographic, duotone, stencil/halftone, architectural wireframe, retro-modern |
| **Logo Presentation** | Is the mark shown as solid white, gradient-filled, stenciled/dotted, outlined, embossed, 3D rendered? |
| **Unique Signature Moves** | What makes THIS reference special? (e.g., Lockbox's floating charcoal cards on pastel paper, Lumora's chromatic airbrush diffusion, Thesis's soft gradient blobs) |

### → Step 3: Generate the REFERENCE INSTRUCTION Block

Build a `REFERENCE INSTRUCTION` block that goes at the **top of the final prompt** (Phase 4). This block has two halves:

**Half 1: EXTRACT (what to replicate):**
Describe the surface treatment, layout formula, card structure, color architecture, typography contrast, and illustration style using precise, visual language. Reference specific hex values, texture names, and spatial relationships.

**Half 2: BLOCK (what NOT to copy):**
Explicitly ban cloning the reference's logo mark, brand name, tagline, specific illustrations/icons, and exact color palette. Force the AI to apply the reference's QUALITY STANDARD to a completely new identity.

### → REFERENCE INSTRUCTION Template

```
REFERENCE INSTRUCTION - [REFERENCE NAME] AESTHETIC REPRODUCTION:
You must replicate the EXACT [surface treatment] and [layout formula] of the attached moodboard image:

1. [DNA STRAND 1 - e.g., SURFACE TREATMENT]: [precise description with hex values and texture names]
2. [DNA STRAND 2 - e.g., CARD STRUCTURE]: [precise description of card-to-canvas relationship]
3. [DNA STRAND 3 - e.g., ILLUSTRATION STYLE]: [precise description]
4. [DNA STRAND 4 - e.g., COLOR SYSTEM LAYOUT]: [precise description of how colors are presented]
5. [DNA STRAND 5 - e.g., UNIQUE SIGNATURE MOVE]: [what makes the reference special]

DO NOT copy the "[reference brand name]" name, DO NOT copy [describe reference logo geometry], DO NOT copy [reference-specific illustrations/icons], and DO NOT use [reference's exact palette] - apply [your chosen palette] instead.
```

### → Quality Signal: Image Resolution

If the user provides a low-resolution reference (under 512px), warn them:

> *"Your reference image is low-res - the AI can still extract the aesthetic direction, but higher resolution (1024px+) will give sharper typography, cleaner textures, and more faithful reproduction of fine details like grain and color gradients."*

Proceed regardless. Low-res references still dramatically outperform no reference at all.

### ✓ Quality Gate: Reference Acquisition

Before moving to Phase 1, confirm:
- Reference image has been analyzed (or user declined to provide one)
- All 8 DNA strands are extracted (if reference provided)
- REFERENCE INSTRUCTION block is written with both EXTRACT and BLOCK halves
- The BLOCK half explicitly bans the reference's logo, name, and palette
- The REFERENCE INSTRUCTION block is ready to prepend to the Phase 4 prompt

---

## Phase 1: Brand Strategy

Before generating anything, extract the brand's meaning. Do not skip this. The entire visual system flows from the strategy. A board built without strategy is just arranged rectangles.

### → Extract these signals

| Signal | What to look for |
|---|---|
| **Category** | Developer tool / AI product / Security / Fintech / Consumer app / Gaming / Voice AI / Compliance / Drone-robotics / Luxury / Editorial / Productivity / Health / Education / Creative tool / Enterprise SaaS |
| **Audience** | Who uses this product and what do they care about? Engineers, executives, consumers, creators, operators |
| **Product function** | What does the product actually do? Build, protect, convert, speak, automate, monitor, create, organize |
| **Emotional promise** | What feeling does the brand deliver? Confidence, precision, freedom, safety, delight, control, clarity |
| **Cultural position** | Where does the brand sit? Premium-serious, playful-accessible, technical-expert, warm-human, bold-creative |
| **Trust level** | How much trust must the brand project? High (security, finance, health) / Medium (SaaS, productivity) / Low-barrier (consumer, gaming) |
| **Visual world** | What does this brand's universe look like? Dark terminals, warm paper, clean glass, industrial metal, organic nature |
| **Core metaphor** | The single abstract idea the brand embodies. Building, shielding, navigating, illuminating, orchestrating |
| **What to avoid** | Explicit anti-signals from the brief. "Not corporate," "not playful," "not generic AI" |
| **Reference quality** | If references are provided: extract grid style, spacing, density, typography scale, accent logic, image treatment |

### → Output the Brand Strategy Brief

State in 3-5 lines the identity direction you are committing to:

> *"Strategy Brief: Dark developer-tool identity for an AI coding agent. Category: developer infrastructure. Audience: senior engineers who ship fast and distrust marketing fluff. Core metaphor: the scaffold - the invisible structure that holds everything together while you build. Emotional promise: quiet confidence and precision. Trust level: high, earned through restraint. Visual world: near-black panels, monospace accents, construction diagrams, terminal chrome. The brand should feel like it was designed by an engineer who also studied typography."*

### → If the brief is vague

Ask exactly ONE question: *"What's the brand name, what does the product do in one line, and is the energy closer to [dark technical] or [light editorial]?"*

If you can infer from context, skip the question and declare your Strategy Brief.

### → Brand-to-Symbol Mapping

Use this to derive symbol logic from the strategy. Do not pick symbols randomly. The symbol must connect to the product's core action or metaphor.

| Product Verb | Symbol Pool |
|---|---|
| Build / create / ship | Scaffold, frame, block, cursor, cornerstone, beam |
| Protect / monitor / guard | Boundary, watchtower, iris, perimeter, seal |
| Connect / integrate / bridge | Node, junction, handshake, bridge, thread |
| Analyze / search / discover | Lens, trace, signal, radar, spectrum |
| Automate / orchestrate / flow | Loop, relay, conductor, chain, rhythm |
| Speak / communicate / assist | Pulse, waveform, beacon, dialogue, resonance |
| Organize / manage / control | Grid, register, index, calibration, dial |
| Compete / win / perform | Edge, apex, vector, strike, crown |
| Design / craft / refine | Chisel, press, specimen, plate, mark |
| Grow / nurture / sustain | Root, canopy, cycle, bloom, terroir |

### ✓ Quality Gate: Strategy

Before moving to Phase 2, confirm:
- All 10 signals are extracted (or inferred)
- Brand Strategy Brief is written (3-5 lines, committed direction)
- Core metaphor is identified and specific (not "innovation" or "technology")
- Symbol pool is narrowed to 2-3 candidates from the mapping table
- You have NOT started generating any images yet

---
