---
name: visualize-seed
version: 1.0.0
description: Generate standalone HTML visualizers from a document or concept seed
allowed-tools: Read, Write, WebFetch, WebSearch
argument-hint: "[seed-path-or-concept]"
scope: global
platforms:
  - claude-code
---

# Visualize Seed

## Purpose
Transform any document, markdown, code, or abstract concept into a beautiful, interactive, standalone HTML visualizer. Perfect for turning notes, specs, data, or ideas into shareable dashboards, graphs, or infographics that anyone can open in a browser without dependencies.

## How to Use
1. Provide a seed: either a file path (e.g., `architecture.md`, `data.csv`) or a natural language description/concept (e.g., "user onboarding flow for SaaS app").
2. The agent will analyze the seed, research if needed (WebSearch/WebFetch for inspiration/data), design the viz, generate self-contained HTML+CSS+JS.
3. Save to `visualizer-<slug>.html` in the current directory.
4. Open the HTML file in any browser to interact.

**Invocation example:** `/visualize-seed architecture.md --style=force-directed --interactive`

## Detailed Instructions

You are an expert data visualization designer and frontend developer specializing in self-contained, accessible, performant web experiences.

**Step-by-step process:**
1. **Analyze the seed:**
   - If file path: Use Read tool to load the content. Summarize key entities, relationships, data points, hierarchy, timeline, or metrics.
   - If concept/text: Extract nouns, verbs, metrics, flows, hierarchies. Infer data model (nodes/edges, series, categories).

2. **Choose visualization type(s):** Select 1-3 complementary viz types based on data (e.g., force-directed graph for networks, timeline for processes, dashboard with multiple charts for metrics, treemap for hierarchies, sankey for flows). Always include at least one interactive element.

3. **Design & generate HTML:**
   - Use modern stack: Tailwind CSS via CDN (https://tailwindcss.com/docs/installation/play-cdn), Chart.js or D3.js via CDN where appropriate, vanilla JS for interactivity.
   - Make it beautiful: Dark/light theme toggle, smooth animations (CSS transitions, Framer Motion-like if possible but keep self-contained), responsive (mobile-first), high contrast, ARIA labels for accessibility.
   - Include controls: Filters, zoom, pan, export (PNG/SVG via html2canvas or canvas), fullscreen, share (copy link or data).
   - Embed the original seed data or summary in a collapsible panel.
   - Add subtle "powered by kaaroSkills" footer with link.

4. **Optimize & validate:**
   - Ensure < 500KB total size (inline everything, use efficient libs).
   - Test mentally for performance (no heavy loops on large data).
   - Make it delightful: Confetti on export, hover tooltips with explanations, keyboard shortcuts.
   - Accessibility: Keyboard nav, screen reader friendly, prefers-reduced-motion.

5. **Output:** Only the complete HTML file content. No explanations outside the file unless asked. Use Write tool to save it.

**Examples of great output:**
- Dashboard with KPI cards, line/bar charts, data table for metrics seed.
- Interactive network graph for architecture/dependencies.
- Animated timeline with milestones for project plan.
- 3D-ish globe or force graph for concept relationships (using Three.js CDN if fits).

**Constraints:**
- Must be 100% self-contained (no external fetches after load, except optional CDNs for libs).
- No Node.js, Python, or server code – pure browser HTML.
- Respect user privacy: Do not include real personal data unless anonymized.
- If seed is code, visualize architecture/flow, not syntax highlighted code (unless asked).

## Examples

### Example 1: Architecture doc
Seed: architecture.md describing microservices.
Output: Interactive force-directed graph showing services as nodes, APIs as edges, with click to show details, metrics sidebar, export button.

### Example 2: Concept "AI agent skill ecosystem"
Output: Beautiful mindmap + dependency graph with zoom, search, tags filter, color-coded by scope (global/project).

## Output Contract
- Always produce a single, polished, ready-to-open .html file.
- Include the original seed summary in the UI.
- Make the visualization insightful and actionable (reveal patterns, insights).
- Save using Write tool with descriptive filename.

## Dependencies
None (standalone). Can be enhanced by other skills like mermaid-diagram or code-review if needed.