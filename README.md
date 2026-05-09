# kaaroSkills

Skill package manager for Claude Code and agent tooling.

Skills are reusable `SKILL.md` prompt templates that Claude loads on invocation via `/skill-name`. kaaroSkills provides discovery, installation, publishing, and a web dashboard for managing them across projects.

---

## Install

```sh
npm install -g kaaro-skills   # once published
# or link locally:
npm link
```

Requires Node ≥ 18.

---

## Quick Start

```sh
# See what skills are installed
skill list

# Install a skill from the default registry
skill install web-seo

# Scaffold a new skill
skill init my-skill
skill edit my-skill

# Start the web dashboard
skill serve
```

---

## Commands

```
skill list [--json] [--global] [--project] [--all] [--registry]
```
Discover all locally installed skills. `--all` includes uninstalled skills from the registry. `--json` emits a machine-readable payload on stdout; all other output goes to stderr.

```
skill context <name>
```
Print a skill's SKILL.md to stdout — pipe it into agent context.

```
skill install <name> [--global]
```
Resolve and install a skill (and its dependencies) from the configured registries. Default scope is project (`.claude/skills/`); `--global` installs to `~/.claude/skills/`.

```
skill init <name> [--global]
```
Scaffold a new skill directory with a frontmatter template.

```
skill edit <name> [--no-commit]
```
Open SKILL.md in `$EDITOR`. Auto-commits on save if the file is git-tracked.

```
skill status
```
Show git sync state for all discovered skills.

```
skill sync [name]
```
Pull the latest SKILL.md from the registry for one skill or all skills.

```
skill publish <path>
```
Generate a `registry.json` entry for a local skill — prints the JSON fragment to stdout, steps to stderr.

```
skill serve [-p <port>]
```
Start a read-only local web dashboard at `http://localhost:3000`.

```
skill registry list
skill registry add <url> [--name <name>] [--project]
skill registry remove <name> [--project]
```
Manage configured registries.

---

## Configuration — `.agents/kaaroRC`

kaaroSkills merges two config files:

| Layer   | Path                  | Purpose              |
|---------|-----------------------|----------------------|
| Global  | `~/.agents/kaaroRC`   | Personal registries, global skill path |
| Project | `.agents/kaaroRC`     | Per-repo overrides (committed to git) |

Minimal example:

```json
{
  "registries": [
    {
      "name": "kaaro",
      "url": "https://github.com/karx/kaaroSkills",
      "primary": true
    }
  ],
  "skillPaths": {
    "global": "~/.claude/skills",
    "project": ".claude/skills"
  }
}
```

Project-level registries take precedence over global for the same name. The `linked[]` array in each `registry.json` enables DNS-like chaining across registries.

---

## Registry Format

A registry is a git repo with a `registry.json` at its root and skill files under `skills/<name>/SKILL.md`.

```json
{
  "name": "kaaro",
  "version": "1",
  "url": "https://github.com/karx/kaaroSkills",
  "linked": [],
  "skills": [
    {
      "name": "web-seo",
      "version": "1.0.0",
      "description": "Add or audit SEO for any web project",
      "invocation": "/web-seo",
      "entry": "skills/web-seo/SKILL.md",
      "tools": ["Read", "Write", "Glob"],
      "tags": ["seo", "web"],
      "platforms": ["claude-code"]
    }
  ]
}
```

### Publishing a skill

```sh
# 1. Generate the registry entry
skill publish ./skills/my-skill > entry.json

# 2. Add it to registry.json skills[] and push the registry repo
```

---

## Skill Format — `SKILL.md`

```markdown
---
name: my-skill
description: One-line description for Claude to decide relevance
allowed-tools: Read, Write, Bash
argument-hint: "[optional argument]"
version: 0.1.0
---

# my-skill

## Overview
...

## Steps
1. ...

## Constraints
- ...

## Output Format
...
```

---

## Output Contract

Following the ffmpeg convention:
- **stderr** — human-readable progress, status, warnings, steps
- **stdout** — data output only (`--json`, `context`, `publish` entry JSON)

This means `--json` output is safe to pipe directly:

```sh
skill list --json | jq '.skills[] | select(.status == "behind")'
```

> **PowerShell 5.1 note:** The `>` redirect re-encodes stdout to UTF-16 LE.  
> Capture cleanly with: `$r = & skill list --json; ($r -join "`n") | ConvertFrom-Json`

---

## Skills in This Repo

| Skill | Description |
|-------|-------------|
| `visualize-seed` | Generate standalone HTML visualizers from a document or concept |
| `web-seo` | Add/audit SEO, Open Graph, JSON-LD, PWA manifest |
| `visualize` | Encode markdown docs into kaaroViewer knowledge-graph JSON |
| `excalidraw-generate` | Generate `.excalidraw` scenes from natural language |
| `excalidraw-library` | Bundle and validate `.excalidrawlib` packages |
| `excalidraw-new-library` | Scaffold a new Excalidraw library workspace |
| `kaaro-percussion` | Build and extend the KaaroPercussion training web app |

---

## Specification

See [SPEC.md](./SPEC.md) for the full W3C-style specification covering conformance, registry resolution, lifecycle state model, and output contracts.

---

## License

MIT
