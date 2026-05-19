# Concept Map Generation

This document describes how to generate concept maps for the UCES Study Summarizer.

## Key Requirements

- **Full landscape A4 page** (297mm x 210mm) - the concept map occupies an entire page
- **No overlapping nodes** - every node must be clearly readable without occlusion
- **Color-coded by subject palette** - use PRIMARY_DARK, PRIMARY_MED, Accent, Accent 2 from the current subject
- **Legend at bottom** - explains the color coding
- **All key concepts included** - not just the "important" ones, ALL concepts from the unit

## Generation Method

### Preferred: Mermaid Mindmap + Playwright

1. Write a Mermaid mindmap diagram using the `mindmap` syntax
2. Embed the Mermaid code in a minimal HTML page that includes the Mermaid JS library
3. Use Playwright to render the HTML and take a screenshot
4. Embed the PNG into the PDF at full landscape A4 width

Mermaid advantages: automatic layout, collision detection, no manual positioning needed.

### Alternative: Pure HTML + CSS + SVG

1. Create an HTML file with CSS-positioned nodes and SVG connection lines
2. Manually position nodes to ensure no overlap
3. Use Playwright to screenshot
4. Embed the PNG

Use this alternative only when Mermaid cannot express the required relationships (e.g., complex multi-directional links).

### Playwright Screenshot Code

```python
from playwright.sync_api import sync_playwright

def capture_concept_map(html_path, output_path):
    with sync_playwright() as p:
        browser = p.chromium.launch()
        # Landscape A4 at 150 DPI = 1754 x 1240 pixels
        page = browser.new_page(viewport={"width": 1754, "height": 1240})
        page.goto(f"file://{html_path}")
        page.screenshot(path=output_path, full_page=True)
        browser.close()
```

## Color Coding (from Subject Palette)

Use the current subject's palette colors:

| Element | Color | Usage |
|---------|-------|-------|
| Central node | PRIMARY_DARK | Main topic of the unit |
| Primary branches | PRIMARY_MED | Major chapter themes |
| Secondary branches | PRIMARY_LIGHT | Sub-topics |
| Accent elements | Accent | Key relationships, important connections |
| Cross-references | Accent 2 | Links to other subjects |
| Text | TEXT_DARK | All node labels |

## Content Rules

- Include ALL key concepts from the unit (not just the "important" ones)
- Show relationships between concepts with labeled arrows/lines where meaningful
- Group related concepts visually (same color, proximity)
- If there are too many concepts (>20), split into 2 sub-maps on separate pages
- Each node label: 2-5 words max, readable at A4 size

## Legend

Always include a small legend at the bottom of the concept map page:
- Color swatches with labels (e.g., "Temas principales", "Subtemas", "Conexiones")
- Keep it compact - max 20% of page height

## When to Generate

- One concept map per unit (at the end of the unit's content, before the exam section)
- For executive combined summaries: one mega concept map connecting all units
- Always generate - never skip the concept map

## HTML Template for Mermaid Approach

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { margin: 0; padding: 15px; background: white; }
    .mermaid { width: 100%; }
  </style>
</head>
<body>
  <pre class="mermaid">
mindmap
  root((Unidad X))
    Tema 1
      Subtema 1.1
      Subtema 1.2
    Tema 2
      Subtema 2.1
      Subtema 2.2
  </pre>
  <script src="https://cdn.jsdelivr.net/npm/mermaid/dist/mermaid.min.js"></script>
  <script>mermaid.initialize({startOnLoad:true, theme:'base', themeVariables:{primaryColor:'#2d5a87'}});</script>
</body>
</html>
```

Replace the `themeVariables` with the current subject's PRIMARY_MED color.
