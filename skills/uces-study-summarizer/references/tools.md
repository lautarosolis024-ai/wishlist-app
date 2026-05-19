# Tools & Packages - UCES Study Summarizer

## Installed Python Packages

| Package | Version | Purpose |
|---------|---------|---------|
| **PyMuPDF (fitz)** | 1.26.7 | Primary PDF text extraction - fast, layout-aware |
| **pypdf** | 6.6.0 | Secondary PDF extraction + validation pass |
| **tiktoken** | 0.12.0 | Token counting before summarization - prevents truncation |
| **chromadb** | 1.5.9 | Vector database - indexes summaries for cross-subject semantic search |
| **ReportLab** | 4.4.9 | PDF generation engine with custom flowables |
| **Tesseract** | 5.5.0 | OCR engine (with `spa+eng` language pack) for scanned PDF pages |

## Open-Source Methodologies Integrated

1. **MinerU** (~30k stars) - Document structure understanding. Applied: extraction pipeline identifies document hierarchy (headings, paragraphs, tables, sidebars, footnotes).
2. **Marker** (~20k stars) - Academic PDF parsing. Applied: special handling for academic formatting (bibliography, figure captions, numbered lists).
3. **LangChain** (~100k stars) - LLM orchestration. Applied: multi-step extraction > chunk > summarize > verify pipeline.
4. **LlamaIndex** (~40k stars) - RAG framework. Applied: semantic chunking by TOPIC boundaries (not arbitrary token counts).
5. **Mermaid.js** (85k stars) - Diagrams-as-code. Applied: concept maps with auto-layout and collision detection via mindmap syntax.
6. **Tesseract OCR** (~55k stars) - OCR fallback for scanned/image-based PDF pages.
7. **Stirling-PDF** (74k stars) - PDF merging for executive combined mode.
8. **Excalidraw** (122k stars) - Alternative hand-drawn concept map style (backup option).
9. **Draw.io** (~45k stars) - Complex diagrams for quantitative subjects.
10. **PDF.js** (~50k stars) - Reference for robust extraction patterns.
11. **ChromaDB** (~18k stars) - Cross-subject semantic search index.
12. **tiktoken** (~17k stars) - Token counting for processing strategy.

## Persistent Memory Workflow

The UCES skill integrates with the persistent-memory skill (SQLite + FTS5) to maintain context across sessions.

### When to READ memory
- At the start of every `/uces` invocation, query for existing summaries of the same subject
- This helps avoid duplicating work and enables cross-unit references
- Query format: search by subject name and/or unit number

### When to WRITE memory
- After successfully generating a summary PDF, store metadata:
  - Subject name
  - Unit number
  - Key concepts covered (as comma-separated tags)
  - Date of generation
  - File path of the generated PDF
- This enables the executive combined mode to find all prior units

### Executive Combined Mode
- Query persistent-memory for ALL units of the current subject
- If units are missing, prompt the user to send them
- Use stored concept lists to build cross-unit connections

## Font Paths

| Font | Path | Usage |
|------|------|-------|
| Liberation Serif | `/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf` | Body text |
| Liberation Sans | `/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf` | Cross-references, UI |
| DejaVu Sans | `/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf` | Table headers |
| DejaVu Sans Bold | `/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf` | Table headers (bold) |
| Noto Serif SC | `/usr/share/fonts/truetype/noto-serif-sc/NotoSerifSC-Regular.ttf` | Headings |
| Noto Serif SC Bold | `/usr/share/fonts/truetype/noto-serif-sc/NotoSerifSC-Bold.ttf` | Headings (bold) |
| LXGW WenKai | `/usr/share/fonts/truetype/lxgw-wenkai/LXGWWenKai-Regular.ttf` | Margin annotations (handwritten) |

## Available Workspace Skills

| Skill | Purpose |
|-------|---------|
| **pdf** | ReportLab scripts, custom flowables, PDF generation patterns |
| **persistent-memory** | SQLite + FTS5 memory across sessions |
| **aminer-academic-search** | Academic paper search (for enrichment if needed) |
| **agent-browser** | Playwright for concept map rendering |
| **charts** | Alternative chart/diagram generation |
