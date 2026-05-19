---
name: uces-study-summarizer
description: "Ultra-premium study summarizer for UCES university students. Use this skill WHENEVER the user types /uces, or sends a PDF study document and asks for a summary, resumen, or study notes. Covers 5 subjects: Administracion, Fundamentos de Economia I, Instrumentos Cuantitativos, Marketing, Analisis Conceptual. Generates professional PDF summaries with concept maps, annotations, exam simulations, and cross-references. Also triggers when the user mentions UCES study materials, study summaries for Argentine university subjects, or premium academic PDF generation with marginal notes."
---

# UCES Study Summarizer - Ultra Premium

## Trigger
**Command: `/uces`**
Activates ONLY when the user types `/uces` and attaches/sends a PDF. Never auto-trigger on unrelated messages.

## Quality Mandate (Non-Negotiable)
> "The marginal cost of completeness is near zero with AI. If a detail exists in the source material and is relevant to the subject, it belongs in the summary. Do not simplify away substance. Do not omit 'minor' details. The student should NEVER need to go back to the original PDF because something was missing. Cover absolutely everything - every heading, every author, every statistic, every example, every case study. The goal is not to make the summary short - it is to make it complete and easy to study from."

## User Profile
- First-year marketing student at UCES (Universidad de Ciencias Empresariales y Sociales), Argentina
- 5 subjects: Administracion, Fundamentos de Economia I, Instrumentos Cuantitativos, Marketing, Analisis Conceptual
- Tone: normal, understandable, not criollo slang, not overly formal - respect subject terminology
- Language: ALL outputs in Spanish (preserve English technical terms when appropriate)

## Color Palettes Per Subject

| Subject | PRIMARY_DARK | PRIMARY_MED | PRIMARY_LIGHT | Accent | Accent 2 |
|---------|-------------|-------------|---------------|--------|----------|
| **Administracion** | #1e3a5f | #2d5a87 | #3a7ab5 | #059669 | #D97706 |
| **Marketing** | #c2410c | #ea580c | #f97316 | #0d9488 | #7c3aed |
| **Fundamentos de Economia I** | #1e40af | #2563eb | #3b82f6 | #059669 | #dc2626 |
| **Instrumentos Cuantitativos** | #4338ca | #6366f1 | #818cf8 | #0891b2 | #059669 |
| **Analisis Conceptual** | #7e22ce | #9333ea | #a855f7 | #0891b2 | #dc2626 |

Fixed colors (all subjects): TEXT_DARK=#1a1a2e, TEXT_GRAY=#4a4a5a, BG_LIGHT=#f0f4f8, ACCENT_RED=#DC2626, TABLE_ALT_ROW=#e8eef5

## Tools & Extraction Pipeline
The extraction pipeline uses PyMuPDF + pypdf (dual extraction), Tesseract OCR (scanned pages fallback), tiktoken (token counting), and ReportLab (PDF generation). See `references/tools.md` for full details on installed packages, integrated methodologies, and the persistent-memory skill.

## Workflow

### Per-Unit Mode (default)
1. User types `/uces` + attaches PDF
2. Identify subject, unit number, extract ALL content from EVERY page (see Extraction Rules)
3. **Check persistent-memory** for any previously generated summaries of this subject/unit
4. Build Pre-Generation Checklist (all topics, authors, stats, examples must be listed)
5. Generate complete summary PDF
6. **Store summary metadata** in persistent-memory (subject, unit, concepts covered, date, file path)
7. Deliver PDF to user via send_message
8. Repeat for next unit

### Executive Combined Mode
After user confirms all units sent ("Terminaste de pasar todas las unidades?"):
- Query persistent-memory for all units of this subject
- Generate ONE condensed executive PDF combining ALL units
- Mega concept map, 15-20 exam questions across all units, cross-unit connections
- Designed for pre-exam review

## Extraction Rules (Multi-Engine Pipeline)

### Step 1: Dual Text Extraction
1. Extract with PyMuPDF (fitz) - primary method
2. Extract with pypdf - secondary validation
3. Compare: flag any content in one but not the other

### Step 2: OCR Fallback for Scanned Pages
- Any page where BOTH methods return <50 chars = treat as scanned
- Render page as image (PyMuPDF get_pixmap at 150 DPI)
- Run Tesseract OCR with `spa+eng` languages
- Save OCR results and merge with text extraction

### Step 3: Token-Aware Processing (tiktoken)
1. Count total tokens in merged text
2. If >12k tokens: split by chapter boundaries
3. If >30k tokens: split by sub-chapters with overlap
4. NEVER delete concepts - if tokens insufficient, simplify non-essential prose only

### Pre-Generation Checklist (MANDATORY before writing PDF)
1. List ALL topics/headings from extracted text
2. List ALL authors mentioned
3. List ALL statistics/numbers
4. List ALL examples/companies/case studies
5. Verify each maps to a section in outline - if missing, add it
6. Count: source concepts == outline concepts (must be 100%)

## Content Generation Rules
- Every heading in source = a section in summary
- Every author = coverage with context (2-3 sentences, embedded in relevant section)
- Every theory = its own subsection
- Every example/company = appears in summary
- Every statistic = included and contextualized
- Source paragraph = at least a paragraph in summary; source page = significant coverage
- Every concept needs at least one real-world example (ejemplificacion)
- Reformulate complex phrases into plain language naturally (never replace terminology, add clarity)

## Document Structure - Per-Unit PDF

### 1. Cover Page
UCES logo, subject name (PRIMARY_DARK, bold), "Resumen de Estudio - Unidad X", unit subtitle (accent color), date, university. Colored bars top/bottom, accent vertical bar left, decorative circles.

### 2. Table of Contents
3-level hierarchy (Chapter > Section > Subsection), dot leaders with page numbers.

### 3. Main Content (70/30 Two-Column Layout)
Left 70%: text, bullets, definitions, Concepto Clave boxes, micro-summaries.
Right 30%: handwritten margin annotations (LXGWWenKai font).
See `references/pdf-layout.md` for exact visual specs.

### 4. Concepto Clave Boxes
Only for DEFINITIVE concepts (official definitions, fundamental formulas). 2-4 per chapter max.
Visual: accent border, light tinted bg, "Concepto Clave" label.

### 5. Comparative Tables
When comparing 2+ items and table adds clarity. ALL tables use EXACT same standardized format:
- Header: PRIMARY_DARK background, white text, DejaVuSans-Bold 9pt
- Cells: LiberationSerif 8.5pt, alternating rows (white / TABLE_ALT_ROW)
- Thin horizontal lines (#cccccc) between rows
- 3mm horizontal padding, 2mm vertical padding
See `references/pdf-layout.md` for full table specification.

### 6. "En Resumen" Micro-Summaries
At end of EACH subsection. 2-3 italic lines. TEXT_GRAY, "En resumen:" prefix in PRIMARY_MED.

### 7. Inline Cross-References (Same Subject)
Format: `[ver Seccion X: Nombre]` - LiberationSans 8pt, PRIMARY_MED color.
These are inline tags within text, NOT separate sections.

### 8. Concept Map (FULL Landscape A4 Page)
Occupies an entire landscape A4 page (297mm x 210mm).
Preferred: Mermaid mindmap syntax rendered via Playwright > PNG > embed.
Alternative: Playwright HTML+CSS+SVG > screenshot > embed.
Requirements: no overlapping nodes, color-coded by subject palette, legend at bottom.
See `references/concept-maps.md` for full specs.

### 9. Simulated Exam (10 questions)
Mixed: multiple choice, development, complete/cloze, true/false with justification.
For Instrumentos Cuantitativos: math problems with step-by-step walkthrough.
Medium/hard difficulty, covers ALL topics from the unit.

### 10. Answer Key
All answers with brief explanations. Math problems: full step-by-step walkthrough.

## Content Techniques (Mandatory)
- **Reformulaciones**: simplify complex phrases naturally (not forced). Original term first, then parenthetical/sentence with simpler version
- **Clasificacion**: bullets with arrows, bold labels, hierarchical indentation
- **Ejemplificacion**: every major concept gets a real-world example. Use real company names when possible
- **Aportes y Limitaciones**: 1-2 sentences embedded naturally per theory/model
- **Analogias**: occasional, only when genuinely clarifying

## Margin Annotations
See `references/annotations-guide.md` for full rules. Key points:
- Font: LXGWWenKai, max 15 words, random side/color from palette
- CRITICAL: must NOT repeat explanation text from main column - must ADD something different
- 8 types: memory hooks, cross-subject links, "don't confuse with", exam predictions, real-world apps, contrasting insights, stat callouts, formula shortcuts
- Density: ~1 annotation per 2-3 key concepts (not every paragraph)

## Cross-References Between DIFFERENT Subjects
ONLY between different subjects (same-subject uses inline tags). Embed naturally within text, 1-2 sentences max. Not a separate section.

## Biographies
EVERY author mentioned in source = 2-3 sentences embedded within the relevant section. Never a separate section.

## Triple Quality Pass (MANDATORY)
1. **Completeness**: every page, author, concept, example, stat, heading covered?
2. **Annotation Quality**: no repeats? All under 15 words? All add value (not echoing main text)?
3. **Exam Coverage**: covers ALL topics? All formats? Answer key complete?
If ANY check fails: DO NOT DELIVER. Fix and regenerate.

## Feature Blacklist (NEVER include these)
Flashcards, ranking, trampas comunes, model cards, cross-materia dictionary, contradictions flagging, glossary section, complexity indicator, version/print info, cheat sheet, study calendar, section infographics, checklist, numeros destacados.

## Section Blacklist (NEVER as separate sections)
Cross-references, prerequisite map, biographies, timeline, glossary - all must be embedded naturally or omitted.

## Output
Save PDF to: `/home/z/my-project/download/[Subject]_U[N]_Resumen.pdf`
Example: `Administracion_U2_Resumen.pdf`, `Marketing_U1_Resumen.pdf`
Always deliver via send_message with the file attached.
