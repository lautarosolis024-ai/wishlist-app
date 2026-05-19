# PDF Layout Specification - UCES Study Summarizer

This document defines the exact visual layout for the generated PDF summaries. All colors reference the subject palette defined in SKILL.md - substitute the palette values based on the current subject.

## Page Setup

- **Page size**: A4 (210mm x 297mm), portrait for content, landscape for concept maps
- **Margins**: 15mm top, 15mm bottom, 15mm outer edge, 15mm inner edge
- **Base font**: Liberation Serif (body text), size 10pt
- **Line spacing**: 1.3x

## Two-Column Layout (70/30 Split)

The main content area is split into two columns on every content page.

### Left Column (70% = ~135mm)
- Contains all primary content: summaries, tables, definitions, Concepto Clave boxes
- Standard body text, headings, subheadings
- All visual elements except concept maps (those get their own full page)

### Right Column (30% = ~58mm)
- Contains ONLY handwritten-style marginal annotations
- Each annotation is anchored to a specific concept in the left column
- Rendered using LXGW WenKai font (path: `/usr/share/fonts/truetype/lxgw-wenkai/LXGWWenKai-Regular.ttf`)
- Font size: 8-9pt
- Each annotation in a random color from the annotation palette
- Annotations alternate randomly between left-side and right-side placement
- Maximum 15 words per annotation - hard limit
- NO bold, NO highlights, NO underlines in annotations

### Annotation Color Palette (fixed across all subjects)
```
#2563EB  (blue)
#DC2626  (red)
#059669  (green)
#D97706  (amber)
#7C3AED  (violet)
#0891B2  (cyan)
#DB2777  (pink)
#4338CA  (indigo)
```

## Cover Page

- Full-page cover with UCES branding
- Logo: `assets/uces-logo.png` (centered, top area)
- Title: Subject name in PRIMARY_DARK, bold, 22pt
- Subtitle: "Resumen de Estudio" + unit number, PRIMARY_MED
- Date of generation, university name (TEXT_GRAY, 10pt)
- Colored bars: top bar PRIMARY_DARK (full width, 8mm), bottom bar PRIMARY_MED (full width, 5mm)
- Accent vertical bar on left edge (Accent color, 6mm wide)
- Decorative circles in PRIMARY_LIGHT (top-right, bottom-left, low opacity)
- The cover does NOT use the two-column layout

## Table of Contents

- Appears on page 2 (after cover)
- Three-level hierarchy: Chapters > Sections > Subsections
- Page numbers aligned right
- Leader dots between section name and page number
- H1 entries: PRIMARY_DARK, bold
- H2 entries: PRIMARY_MED, regular
- H3 entries: TEXT_GRAY, regular

## Section Formatting

### Headings (use subject palette colors)
- **H1 (Unit/Chapter title)**: 16pt, Noto Serif SC Bold, PRIMARY_DARK
- **H2 (Section)**: 13pt, Noto Serif SC Bold, PRIMARY_MED
- **H3 (Subsection)**: 11pt, Noto Serif SC Bold, TEXT_DARK

### Body Text
- 10pt, Liberation Serif
- Color: TEXT_DARK (#1a1a2e)
- Alignment: justified
- First paragraph after heading: no indent
- Subsequent paragraphs: 5mm indent

### Clasificacion (Visual Organization)
- Bullet lists with arrows for cause-effect or flow relationships
- Numbered lists for sequential processes
- Dash lists for sub-items
- Bold labels for key terms
- Hierarchical indentation for nested concepts

### Reformulaciones
- Present the original technical term/concept first
- Follow with a parenthetical or sentence that reformulates it in simpler language
- Example: "La division del trabajo (separar una tarea compleja en partes mas simples que cada persona hace)"
- Keep original terminology - never replace it, only add clarity

### Ejemplificacion
- Include examples naturally within the flow of content
- Use italicized text or indented block for visual distinction
- Examples should be concrete, specific, and relatable
- For business concepts: use real company names when possible

## Standardized Comparative Table Format

ALL comparative tables in every subject use this exact same format. Consistency is critical - the student should recognize the table style instantly regardless of subject.

### Header Row
- Background: PRIMARY_DARK (from current subject palette)
- Text color: white
- Font: DejaVuSans-Bold, 9pt
- Cell padding: 3mm horizontal, 2.5mm vertical

### Data Rows
- Font: LiberationSerif, 8.5pt
- Text color: TEXT_DARK
- Alternating row backgrounds: white / TABLE_ALT_ROW (#e8eef5)
- Cell padding: 3mm horizontal, 2mm vertical
- Horizontal lines between rows: thin (#cccccc), 0.5pt

### Rules
- Tables work with 2+ items (don't force a table for a single item)
- First column is typically the item being compared (e.g., author name, theory name)
- Keep cell text concise - this is a comparison, not a full explanation
- If a cell needs more than 2 lines, the concept probably needs its own subsection instead

### Example Structure
```
+------------------+-------------------+-------------------+
|    (header in    |   PRIMARY_DARK    |   white text)     |
|    DejaVuSans    |   background)     |   Bold 9pt)       |
+------------------+-------------------+-------------------+
| (white row)      | LiberationSerif   | 8.5pt, TEXT_DARK  |
+------------------+-------------------+-------------------+
| (TABLE_ALT_ROW)  | LiberationSerif   | 8.5pt, TEXT_DARK  |
+------------------+-------------------+-------------------+
```

## Concepto Clave Boxes

- Only for DEFINITIVE concepts (official definitions, fundamental formulas)
- Limit: 2-4 per chapter
- Visual: left border 4px in Accent color, background in BG_LIGHT (#f0f4f8)
- Label: "Concepto Clave" in PRIMARY_MED, bold, 10pt
- Content: the definition or formula, LiberationSerif 10pt, TEXT_DARK

## "En Resumen" Micro-Summaries

- At end of EACH subsection
- Format: "En resumen:" in PRIMARY_MED, bold, followed by 2-3 italic lines
- Text color: TEXT_GRAY (#4a4a5a)
- Font: LiberationSerif Italic, 9pt

## Exam Simulation Section

- Separated by a full-width horizontal rule in PRIMARY_MED
- Header: "Simulacro de Examen" in PRIMARY_DARK, 16pt, Noto Serif SC Bold
- Questions numbered sequentially
- Question type tags: [MC] Multiple choice, [D] Desarrollo, [C] Completar, [P] Problema (Instrumentos Cuantitativos only)
- Each question in TEXT_DARK, 10pt
- Answer key on a separate page, page break before it
- Answer key header: "Respuestas" in PRIMARY_MED, 14pt

## File Output

- Save to: `/home/z/my-project/download/[Subject]_U[N]_Resumen.pdf`
- For compiled executive summaries: `[Subject]_Parcial_Resumen.pdf`
- Always provide the full file path to the user
