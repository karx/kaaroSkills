# Agent Skill Registry Specification

**Specification:** `skill-registry`
**Version:** 0.2 (Working Draft)
**Date:** 2026-05-04
**Reference implementation:** kaaroSkills CLI v0.1.0
**Editors:** Kartik Arora (kartik.arora1214@gmail.com)
**Repository:** https://github.com/karx/kaaroSkills
**Feedback:** https://github.com/karx/kaaroSkills/issues

---

## Abstract

This specification defines a platform-agnostic registry and packaging format for **Agent Skills** — reusable, invocable capability units consumed by AI agent harnesses. It specifies the data model for skill manifests and registry indexes, the resolution algorithm for dependency and name lookup across federated registries, the configuration layering model, and the interface contract a conformant client tool MUST expose. The specification is intentionally independent of any specific agent harness (such as Claude Code, GitHub Copilot, or Cursor) and of any specific hosting platform.

---

## Status of This Document

This is a **Working Draft**. It reflects the design implemented in kaaroSkills v0.1.0 and documents known gaps between that implementation and the intended design. Sections marked ⚠️ identify divergence between this specification and the reference implementation. The specification will advance to **Candidate Recommendation** once the gaps are resolved and two independent implementations exist.

This document is published as a living specification. The editors welcome issues and pull requests at the repository listed above.

---

## Table of Contents

1. [Conformance](#1-conformance)
2. [Terminology and Definitions](#2-terminology-and-definitions)
3. [Architecture Overview](#3-architecture-overview)
4. [Data Model](#4-data-model)
   - 4.1 [Skill Manifest — `SKILL.md`](#41-skill-manifest--skillmd)
   - 4.2 [Registry Index — `registry.json`](#42-registry-index--registryjson)
   - 4.3 [Client Configuration — `kaaroRC`](#43-client-configuration--kaarorc)
5. [Lifecycle States](#5-lifecycle-states)
6. [Registry](#6-registry)
   - 6.1 [Hosting Requirements](#61-hosting-requirements)
   - 6.2 [Federation via Linked Registries](#62-federation-via-linked-registries)
   - 6.3 [Caching](#63-caching)
7. [Resolution Algorithm](#7-resolution-algorithm)
   - 7.1 [Name Syntax](#71-name-syntax)
   - 7.2 [Lookup Procedure](#72-lookup-procedure)
   - 7.3 [Dependency Resolution](#73-dependency-resolution)
   - 7.4 [Error Codes](#74-error-codes)
8. [Configuration Layering](#8-configuration-layering)
9. [Client Interface](#9-client-interface)
   - 9.1 [Output Contract](#91-output-contract)
   - 9.2 [Exit Codes](#92-exit-codes)
   - 9.3 [Commands](#93-commands)
10. [Agent Harness Integration](#10-agent-harness-integration)
11. [Security Considerations](#11-security-considerations)
12. [Privacy Considerations](#12-privacy-considerations)
13. [Non-Goals](#13-non-goals)
14. [Open Issues](#14-open-issues)
15. [References](#15-references)

---

## 1. Conformance

### 1.1 RFC 2119 Keywords

The key words **MUST**, **MUST NOT**, **REQUIRED**, **SHALL**, **SHALL NOT**, **SHOULD**, **SHOULD NOT**, **RECOMMENDED**, **MAY**, and **OPTIONAL** in this document are to be interpreted as described in [RFC 2119].

### 1.2 Conformance Classes

This specification defines four conformance classes. A conformant implementation MUST satisfy all normative requirements applicable to its class.

| Class | Description |
|---|---|
| **Registry** | A service or repository that publishes a `registry.json` index |
| **Skill** | A skill manifest file and its accompanying folder structure |
| **Client** | A tool that installs, discovers, and manages skills on behalf of a user |
| **Agent Harness** | A runtime that loads and executes skills during an agent session |

A single implementation MAY conform to more than one class simultaneously. For example, a CLI tool (Client) that also hosts a registry (Registry) must satisfy requirements for both.

> **Note on manifest file naming:** This specification uses `SKILL.md` as the conventional entry point filename. However, different agent harnesses use different conventions (`AGENT.md`, `AGENTS.md`, `.cursorrules`, workspace instruction files). A conformant Registry MUST specify the actual entry point filename in the `entry` field of each `SkillEntry`. A conformant Client MUST use the `entry` field path and MUST NOT assume the filename is `SKILL.md`. The filename `SKILL.md` is a recommendation, not a requirement. See §4.1 and Open Issue #7.

### 1.3 Extensibility

Any conformance class MAY define additional fields or behaviors beyond those specified here, provided they do not conflict with normative requirements. Clients MUST ignore unrecognized fields in `registry.json`, `SKILL.md` frontmatter, and `kaaroRC` rather than treating them as errors.

---

## 2. Terminology and Definitions

**Agent Harness**
A runtime environment that loads skills and makes them available for invocation during an AI agent session. A harness is responsible for providing skill content to the underlying model and enforcing tool allowlists. Known harnesses include: Claude Code, Claude cowork, GitHub Copilot extension, GitHub Copilot CLI, opencode, Pi, Cursor, and Aider. See §10.5 for registered platform identifiers.

**Skill**
A self-contained, reusable capability unit expressed as a natural language manifest file within a dedicated folder. A skill is the atomic unit of this specification. It encodes instructions, constraints, and tool requirements that an agent harness loads at session start. The manifest file is conventionally named `SKILL.md` but the actual filename is declared by the registry entry's `entry` field and MAY vary by harness convention.

**Slash Command**
A lightweight, single-file variant of a skill: a bare `.md` file in a harness-defined commands directory, with no enclosing folder and no required frontmatter. Slash commands are a subset of skills with `scope: command`.

**Registry**
A content-addressable index of skills, represented as a `registry.json` file served from a git repository or static HTTP origin. Multiple registries form a directed resolution chain.

**Linked Registry**
A registry referenced by another registry's `linked[]` array. Linked registries extend the resolution chain without requiring them to be named in the client's local configuration.

**Client**
Any tool (CLI, SDK, IDE plugin) that implements the [Client Interface](#9-client-interface) defined in this specification. The reference implementation is the `skill` CLI.

**kaaroRC**
A JSON configuration file that defines which registries a client queries and where local skills are stored. Two layers exist: a global file (`~/.agents/kaaroRC`) and a project file (`.agents/kaaroRC`). Project values override global values.

**Skill Path**
A filesystem directory that a client scans for locally installed skills. Clients MUST support at least a `global` and a `project` skill path.

**Scope**
A classification that advises where a skill should be installed and whether it applies globally or per-project. Valid values: `global`, `project`, `command`.

**Invocation**
The string a user or agent types to activate a skill within an agent harness (e.g., `/visualize-seed`). The invocation MUST begin with `/` followed by the skill's canonical name.

**Entry Point**
The `SKILL.md` file that is the primary (and potentially only) required file of a skill. A registry entry's `entry` field points to this file relative to the registry repo root.

**Dependency**
A skill that another skill declares as a prerequisite. Dependencies are expressed as scoped (`@registry/name`) or unscoped (`name`) references and resolved through the same algorithm as explicit installs.

**NXSKILL**
The error condition that results when a skill name cannot be resolved through any reachable registry in the resolution chain.

---

## 3. Architecture Overview

```
┌──────────────────────────────────────────────────────────────────┐
│  Agent Harness  (Claude Code / Copilot / Cursor / …)             │
│  Loads SKILL.md files from Skill Paths at session start          │
└────────────────────────────┬─────────────────────────────────────┘
                             │ reads files from
┌────────────────────────────▼─────────────────────────────────────┐
│  Skill Paths  (~/.claude/skills/, .claude/skills/, …)            │
│  Filesystem truth: what is installed is what is real             │
└──────┬──────────────────────────────────────────────┬────────────┘
       │ managed by                                   │ scanned by
┌──────▼───────────┐                        ┌─────────▼───────────┐
│  Client (skill)  │                        │  Client (skill)     │
│  install/sync    │                        │  list/status        │
└──────┬───────────┘                        └─────────────────────┘
       │ resolves via
┌──────▼───────────────────────────────────────────────────────────┐
│  Registry Chain                                                   │
│                                                                   │
│  primary registry ──linked──► upstream ──linked──► …             │
│  (kaaroRC)                    (registry.json)                    │
│                                                                   │
│  Each registry: git repo with registry.json at root              │
└──────────────────────────────────────────────────────────────────┘
```

**Key invariants:**

1. **Filesystem is truth.** A skill present on disk is real regardless of registry state. The registry provides metadata and versioning, not authority over existence.
2. **Registries do not own skills.** A registry indexes skills; it does not host or gate them. Skills can be installed from a registry and then exist independently.
3. **Resolution is federated, not centralised.** Any git repository conforming to this specification is a valid registry. No central authority is required.
4. **Agents are first-class consumers.** All client output is machine-readable. The `skill context` command is a first-class primitive for piping skill content into an agent session.

---

## 4. Data Model

### 4.1 Skill Manifest — `SKILL.md`

A conformant Skill MUST provide a `SKILL.md` file as its entry point. The file MUST begin with a YAML frontmatter block delimited by `---` markers. The frontmatter MUST be valid YAML [YAML 1.2].

#### 4.1.1 Required Fields

| Field | Type | Constraints |
|---|---|---|
| `name` | string | MUST match the enclosing folder name. MUST match `/^[a-z0-9-]+$/`. |
| `description` | string | MUST be a single line, MUST NOT exceed 200 characters. SHOULD begin with a verb. SHOULD state the trigger condition and the outcome. |

#### 4.1.2 Optional Fields

| Field | Type | Default | Description |
|---|---|---|---|
| `version` | string | — | Semver [SEMVER]. Clients use this for update comparison. RECOMMENDED. |
| `allowed-tools` | string \| string[] | — | Comma-separated string or YAML list of tool names the skill requires. The agent harness SHOULD use this as an allowlist for the skill's session. |
| `argument-hint` | string | — | Human-readable hint for expected arguments, shown in `skill list` output (e.g., `"[seed-path]"`). |
| `scope` | string | `"global"` | Advisory scope: `global`, `project`, or `command`. |
| `platforms` | string[] | — | Advisory list of agent harness identifiers (e.g., `["claude-code"]`). Harnesses SHOULD skip skills whose `platforms` list does not include their identifier, unless `platforms` is absent (meaning all platforms). |

#### 4.1.3 Example

```yaml
---
name: visualize-seed
description: "Generate a standalone HTML visualizer from a document or concept seed"
version: 1.0.0
allowed-tools: Read, Write, WebFetch, WebSearch
argument-hint: "[seed-path-or-concept]"
scope: global
platforms:
  - claude-code
---

(skill body — instructions for the agent, written in natural language)
```

#### 4.1.4 Validation Rules

A conformant Skill MUST satisfy all of the following:

- The `name` in frontmatter MUST equal the enclosing directory name.
- The `name` in frontmatter MUST equal the `name` in the corresponding registry entry, if one exists.
- A mismatch between any of these three names is a **name conflict error** and MUST be reported by conformant clients.
- The file MUST be UTF-8 encoded, MUST NOT include a BOM.

---

### 4.2 Registry Index — `registry.json`

A conformant Registry MUST provide a `registry.json` file at the root of its repository. The file MUST be valid JSON [RFC 8259].

#### 4.2.1 Root Object

| Field | Type | Required | Constraints |
|---|---|---|---|
| `name` | string | REQUIRED | Registry identifier. MUST match `/^[a-z0-9-]+$/`. MUST be unique within a resolution chain. |
| `version` | string | REQUIRED | Schema version. Current value: `"1"`. |
| `url` | string | REQUIRED | Canonical URL of this registry's git repository. |
| `description` | string | OPTIONAL | Human-readable description of the registry. |
| `linked` | string[] | OPTIONAL | Ordered list of URLs of upstream registries. Default: `[]`. |
| `skills` | SkillEntry[] | REQUIRED | Array of skill entries. MAY be empty. |

#### 4.2.2 SkillEntry Object

| Field | Type | Required | Constraints |
|---|---|---|---|
| `name` | string | REQUIRED | MUST match `/^[a-z0-9-]+$/`. MUST match the skill's folder name and `SKILL.md` frontmatter `name`. |
| `version` | string | REQUIRED | Valid semver. |
| `description` | string | REQUIRED | Single line, MUST NOT exceed 120 characters. |
| `invocation` | string | REQUIRED | MUST be `"/"` followed by the skill `name`. |
| `entry` | string | REQUIRED | Path to `SKILL.md` relative to the registry repo root. The path MUST resolve to an existing file in the repository. |
| `tools` | string[] | OPTIONAL | List of tool names required by the skill. SHOULD match `allowed-tools` in the `SKILL.md` frontmatter. |
| `tags` | string[] | OPTIONAL | Free-form classification tags. Each tag MUST match `/^[a-z0-9-]+$/`. |
| `dependencies` | string[] | OPTIONAL | Ordered list of skill names this skill depends on. Each entry MUST be a valid scoped (`@registry/name`) or unscoped (`name`) skill reference. Default: `[]`. |
| `platforms` | string[] | OPTIONAL | Advisory list of agent harness identifiers. Absent means all platforms. |
| `scope` | string | OPTIONAL | Advisory scope: `"global"`, `"project"`, or `"command"`. Default: `"global"`. |
| `argumentHint` | string | OPTIONAL | Human-readable argument hint string. |

#### 4.2.3 Example

```jsonc
{
  "name": "kaaro",
  "version": "1",
  "url": "https://github.com/karx/kaaroSkills",
  "description": "Personal skill registry for agent tooling",
  "linked": [],
  "skills": [
    {
      "name": "visualize-seed",
      "version": "1.0.0",
      "description": "Generate standalone HTML visualizers from a document or concept seed",
      "invocation": "/visualize-seed",
      "argumentHint": "[seed-path-or-concept]",
      "entry": "skills/visualize-seed/SKILL.md",
      "tools": ["Read", "Write", "WebFetch", "WebSearch"],
      "tags": ["visualization", "html"],
      "dependencies": [],
      "platforms": ["claude-code"],
      "scope": "global"
    }
  ]
}
```

---

### 4.3 Client Configuration — `kaaroRC`

A conformant Client MUST support a two-layer configuration file at `~/.agents/kaaroRC` (global) and `.agents/kaaroRC` (project). Both files MUST be valid JSON.

#### 4.3.1 kaaroRC Object

| Field | Type | Required | Description |
|---|---|---|---|
| `version` | string | REQUIRED | Schema version. Current value: `"1"`. |
| `registries` | RegistryRef[] | OPTIONAL | Named registries the client queries. Default: `[]`. |
| `linked` | string[] | OPTIONAL | Base set of registry URLs checked after all named registries. Default: `[]`. |
| `skillPaths` | SkillPaths | OPTIONAL | Filesystem paths for skill installation and discovery. |

#### 4.3.2 RegistryRef Object

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string | REQUIRED | Local alias for this registry. MUST match `/^[a-z0-9-]+$/`. |
| `url` | string | REQUIRED | URL of the registry's git repository. |
| `primary` | boolean | OPTIONAL | If `true`, this registry is the target for `skill publish`. At most one registry SHOULD be primary. Default: `false`. |

#### 4.3.3 SkillPaths Object

| Field | Type | Default | Description |
|---|---|---|---|
| `global` | string | `"~/.claude/skills"` | Filesystem path for global skill installation. |
| `project` | string | `".claude/skills"` | Filesystem path for project-scoped skill installation, relative to the project root. |

#### 4.3.4 Merge Semantics

When both global and project `kaaroRC` files are present, a conformant Client MUST merge them as follows:

1. Load the global file as the base.
2. Merge the project file on top using these rules:
   - `registries[]`: union by `name`. Project entries with the same `name` as a global entry override the global entry entirely.
   - `linked[]`: union of both arrays (no deduplication required).
   - `skillPaths`: project values override global values per-key.
   - `version`: project value takes precedence.

---

## 5. Skill State Model

A skill's observable state is described by three independent axes. Each axis is orthogonal — a skill carries a value on all three simultaneously. Clients MUST track and expose all three axes; they MUST NOT collapse them into a single linear lifecycle.

### 5.1 Presence Axis

Describes whether the skill is available on the local filesystem for invocation.

| Value | Meaning |
|---|---|
| `local` | The skill folder and manifest file exist on disk. The skill is invocable by the agent harness. |
| `remote-only` | The skill is listed in a registry but has no local installation. It cannot be invoked until installed. |

### 5.2 Version Control Axis

Describes how the local skill file's history is managed. Applies only to skills with `presence: local`.

| Value | Meaning |
|---|---|
| `git-tracked` | The skill manifest file resides within a git repository. The repository owns version history. `git log`, `git diff`, and `git status` are authoritative for this skill. |
| `file-only` | The skill manifest file is on disk but not inside any git repository. No version history exists outside of the registry. |

### 5.3 Registry Sync Axis

Describes the relationship between the local copy and the registry's canonical version. Requires a registry with a matching skill entry to be reachable.

| Value | Meaning |
|---|---|
| `current` | Local version (from frontmatter) matches the registry entry version. |
| `behind` | Registry has a higher version. `skill sync` or `skill install` will update. |
| `ahead` | Local version is higher than the registry entry. The registry has not been updated yet. |
| `diverged` | Versions differ but the comparison direction cannot be determined (e.g., non-semver versions). |
| `unregistered` | No registry entry found for this skill in any reachable registry. Sync state is unknown. |
| `registry-unavailable` | A registry entry is known to exist (from cache) but the registry is currently unreachable. Stale version shown. |

### 5.4 Combined Display

Clients SHOULD present a combined summary to users. The recommended encoding:

| Presence | VCS | Registry Sync | Recommended display |
|---|---|---|---|
| `local` | `git-tracked` | `current` | `✓ synced` |
| `local` | `git-tracked` | `behind` | `↓ behind` |
| `local` | `git-tracked` | `ahead` | `↑ ahead` |
| `local` | `git-tracked` | `unregistered` | `? unregistered` |
| `local` | `file-only` | `current` | `✓ synced (no git)` |
| `local` | `file-only` | `unregistered` | `? untracked` |
| `remote-only` | — | — | `– not installed` |

---

## 6. Registry

### 6.1 Hosting Requirements

A conformant Registry MUST:

- Serve `registry.json` at the root of a git repository or as a static file at a stable URL.
- Return `registry.json` with `Content-Type: application/json` when served over HTTP.
- Ensure `registry.json` is valid JSON at all times in the default branch.
- Ensure every `entry` path in `skills[]` resolves to a real file in the repository.

A conformant Registry SHOULD:

- Host skill source files in a `skills/` subdirectory at the repo root, with each skill in its own subfolder named after the skill.
- Tag releases using semver git tags when skill versions change.

A conformant Registry MAY:

- Be a private repository, provided clients have access credentials.
- Serve `registry.json` from any URL scheme (HTTPS, file://, or custom).

### 6.2 Federation via Linked Registries

Registries form a directed acyclic graph via their `linked[]` arrays. A conformant Client MUST NOT follow cycles — if a registry URL has already been visited in the current resolution walk, the client MUST skip it.

The resolution order for a given lookup is:

```
primary registry
  → other named registries (in kaaroRC order)
    → kaaroRC.linked[] (in order)
      → each registry's own registry.json.linked[] (breadth-first)
```

### 6.3 Caching

A conformant Client MUST cache registry manifests locally. The cache MUST:

- Store each manifest at a deterministic path keyed by registry name (e.g., `~/.agents/cache/<name>.json`).
- Treat cached manifests as valid for **24 hours** from their fetch time.
- Bust the cache when the user explicitly requests it (e.g., `skill sync --force`).
- Fall back to the cached manifest when the registry is unreachable, and MUST indicate in its output that a cached manifest was used.

⚠️ *v0.1.0 gap:* When using a cached manifest, the client does not currently indicate this to the user.

---

## 7. Resolution Algorithm

### 7.1 Name Syntax

Skill references use one of two forms:

- **Scoped:** `@<registry-name>/<skill-name>` — resolves within the named registry only.
- **Unscoped:** `<skill-name>` — resolves through the full registry chain.

`<registry-name>` and `<skill-name>` MUST each match `/^[a-z0-9-]+$/`.

### 7.2 Lookup Procedure

```
resolve(ref, visited = {}) → { skill, registry, deps }

1. Parse ref:
   a. If scoped (@R/N): registries_to_check = [registry named R]
   b. If unscoped (N):  registries_to_check = ordered chain (§6.2)

2. For each registry R in registries_to_check:
   a. If R.url ∈ visited: skip (cycle guard)
   b. Add R.url to visited
   c. Fetch or load R.registry.json (cache §6.3)
   d. Search skills[] for entry where entry.name == N
   e. If found: return { skill: entry, registry: R }
   f. Recurse into R.linked[] registries (breadth-first)

3. If not found in any reachable registry:
   a. Emit NXSKILL error (§7.4)
   b. Suggest fuzzy matches from all resolved manifests
   c. Report which registries were checked and which were unreachable
```

### 7.3 Dependency Resolution

When installing a skill, a conformant Client MUST:

1. Call `resolve()` for the target skill.
2. For each entry in `skill.dependencies[]`, call `resolve()` recursively.
3. Detect cycles in the dependency graph. A cycle MUST be reported as an error; the install MUST abort.
4. Produce a topological install order: dependencies MUST be installed before the skill that requires them.
5. Skip installing a dependency that is already present on disk at the correct version.

### 7.4 Error Codes

| Code | Name | Meaning |
|---|---|---|
| `NXSKILL` | Skill not found | Name could not be resolved through any reachable registry |
| `NXREG` | Registry unreachable | Registry URL returned an error or timed out |
| `CYCLE` | Dependency cycle | A circular dependency was detected in `dependencies[]` |
| `CONFLICT` | Name conflict | `name` mismatch between folder, frontmatter, and registry entry |
| `SCHEMA` | Schema violation | A required field is absent, malformed, or fails a constraint |

---

## 8. Configuration Layering

Clients discover their configuration by walking up from the current working directory to the filesystem root, collecting all `.agents/kaaroRC` files found, and merging them bottom-up (deepest wins). Global `~/.agents/kaaroRC` is the base.

```
Merge order (first = lowest priority):
  ~/ .agents/kaaroRC          (global)
  /projects/ .agents/kaaroRC  (workspace root, if any)
  /projects/myapp/ .agents/kaaroRC  (project)
```

The `.agents/kaaroRC` file in a project directory SHOULD be committed to version control so that teammates inherit the same registry configuration automatically.

---

## 9. Client Interface

### 9.1 Output Contract

A conformant Client MUST:

- Support a `--json` flag on all commands that produce structured output.
- Write data to **stdout** and diagnostics / errors to **stderr**.
- Produce `--json` output as **strict UTF-8 with no BOM**, one JSON value per invocation, terminated by a single newline. ⚠️ *v0.1.0 bug #1: BOM present on Windows PowerShell.*
- Return exit code `0` on success and a non-zero exit code on failure (see §9.2).

A conformant Client SHOULD:

- Produce human-readable output (colour, icons, tables) when stdout is a TTY, and plain text when stdout is a pipe.
- Not emit any content before or after the JSON object when `--json` is active.

### 9.2 Exit Codes

| Code | Meaning |
|---|---|
| `0` | Success |
| `1` | General error (skill not found, invalid arguments, schema violation) |
| `2` | Registry unreachable (network error or HTTP 4xx/5xx) |
| `3` | Filesystem error (permission denied, disk full) |

### 9.3 Commands

All commands are invoked as `skill <command> [args] [flags]`.

---

#### `skill list [options]`

Discovers skills from all configured `skillPaths` in the current working directory context.

**Flags:**

| Flag | Description |
|---|---|
| `--json` | Emit a JSON array of SkillInfo objects |
| `--global` | Include only global-scope skills |
| `--project` | Include only project-scope skills |
| `--all` | Include registry skills not installed locally (marked `not-installed`) |
| `--registry` | Annotate each local skill with its registry version |
| `--tag <tag>` | Filter by tag (RECOMMENDED, not in v0.1.0) |
| `--platform <id>` | Filter by platform identifier (RECOMMENDED, not in v0.1.0) |

**SkillInfo object (JSON schema):**

```jsonc
{
  "name": "visualize-seed",         // string, REQUIRED
  "description": "...",             // string, REQUIRED
  "invocation": "/visualize-seed",  // string, REQUIRED
  "argumentHint": "[seed-path]",    // string | null
  "tools": ["Read", "Write"],       // string[]
  "version": "1.0.0",              // string | null — from SKILL.md frontmatter
  "scope": "global",               // "global" | "project" | "command"
  "path": "/abs/path/to/folder",   // string — absolute path to skill folder
  "entryPath": "/abs/path/to/SKILL.md",  // string — absolute path to SKILL.md
  "gitTracked": true,              // boolean
  "gitStatus": "clean",            // "clean" | "modified" | "untracked"
  "registryVersion": "1.1.0",      // string | null — present with --registry or --all
  "registryName": "kaaro",         // string | null
  "platforms": ["claude-code"]     // string[] — ⚠️ absent in v0.1.0
}
```

---

#### `skill context <name>`

Writes the full contents of `SKILL.md` to stdout with no transformation. Designed to be piped directly into an agent session.

```sh
skill context visualize-seed | claude --append-system
```

**Behaviour:**

- If the skill is installed locally: write the full `SKILL.md` content to stdout; exit `0`.
- If the skill is not installed locally: write a minimal metadata fragment to stdout; exit `1`; write a suggestion to run `skill install <name>` to stderr.

⚠️ *v0.1.0 gap:* The metadata fragment written on exit `1` is not sufficient as a usable skill prompt. The suggested fix is to exit `1` cleanly with only an error on stderr and nothing on stdout.

---

#### `skill install <name> [--global] [--dry-run]`

Resolves and installs a skill and all its dependencies.

**Procedure:**

1. Run `resolve(name)` per §7.2.
2. Run dependency resolution per §7.3 to produce an ordered install list.
3. For each skill in topological order:
   a. Fetch the raw content of the `entry` file from the registry repository.
   b. Fetch all files within the skill's folder (not only `SKILL.md`). ⚠️ *v0.1.0 bug #3: only `SKILL.md` is fetched.*
   c. Write files to `skillPaths.project` (default) or `skillPaths.global` (if `--global`).
4. Print the invocation shorthand on success.

**`--dry-run`:** Perform all resolution steps and print what would be installed without writing any files.

---

#### `skill init <name> [--global]`

Scaffolds a new skill folder with a `SKILL.md` frontmatter template. Creates `<cwd>/.claude/skills/<name>/SKILL.md` by default, or within the global skill path if `--global` is given.

The scaffolded frontmatter MUST include all required fields (§4.1.1) pre-populated with placeholder values, and SHOULD include all recommended optional fields.

---

#### `skill edit <name> [--no-commit] [--message <msg>]`

Opens `SKILL.md` in the editor identified by `$EDITOR` (falling back to `notepad` on Windows, `vi` on POSIX). On editor exit, if the file was modified and is in a git repository:

- Stages the file with `git add`.
- Commits with a generated message: `skill(<name>): update SKILL.md`.

If `--message` is provided, uses that message. ⚠️ *v0.1.0 gap:* No `--message` flag; commit message is not user-editable.

`--no-commit` skips the automatic commit step.

---

#### `skill status [name]`

Shows per-skill:

- Absolute path to the skill folder
- Git root of the repository containing the skill
- Last commit touching the skill file (`git log -1 --pretty=…`)
- Modification state: `clean | modified | untracked`
- Local version (from frontmatter) vs registry version (if available)
- Whether the local version is `current`, `behind`, or `ahead` of the registry

⚠️ *v0.1.0 gap:* Does not compare local vs registry version. Does not show `behind` state. Git root shown is the `.claude` folder's repo, not the owning project repo.

---

#### `skill sync [name] [--force]`

Fetches the latest `SKILL.md` (and all supporting files — ⚠️ *v0.1.0: only `SKILL.md`*) from the registry's raw source URL and overwrites the local copies. Does not auto-commit.

`--force` busts the registry manifest cache (§6.3) before fetching.

---

#### `skill publish <path>`

Reads the `SKILL.md` at `<path>`, validates it against §4.1, generates a `SkillEntry` JSON fragment suitable for insertion into a `registry.json`, and prints it to stdout.

Does not modify any registry file. This is intentional: the author reviews and manually integrates the output.

---

#### `skill search <query>`

Searches skill `name`, `description`, and `tags` across all reachable registries without installing anything. Returns a list of matching SkillInfo objects annotated with `registryName`.

⚠️ *Not implemented in v0.1.0.*

---

#### `skill info <name>`

Prints a metadata summary for a single skill: name, version, description, tools, tags, dependencies, platforms, registry source. Does not print the full `SKILL.md` body.

⚠️ *Not implemented in v0.1.0.*

---

#### `skill uninstall <name>`

Removes the skill folder from the local skill path. MUST prompt for confirmation before deleting unless `--yes` is given.

⚠️ *Not implemented in v0.1.0.*

---

#### `skill validate <path>`

Lints a `SKILL.md` against the schema defined in §4.1. Reports errors for each violated constraint. Exits `0` if valid, `1` if any errors.

⚠️ *Not implemented in v0.1.0.*

---

#### `skill serve [--port <n>] [--no-open]`

Starts a local HTTP server that:

- Serves `GET /api/skills` as a JSON endpoint with the shape defined below.
- Serves a read-only web UI.
- MUST NOT expose any write operations over HTTP.

**`/api/skills` response shape:**

```jsonc
{
  "skills": [ /* SkillInfo[] — same as skill list --json */ ],
  "registries": [
    {
      "name": "kaaro",
      "url": "https://github.com/karx/kaaroSkills",
      "primary": true,
      "manifest": { /* registry.json contents; null if unreachable */ },
      "cached": false,    // true if manifest was served from cache
      "error": null       // error message string if unreachable
    }
  ],
  "rc": { /* merged kaaroRC object */ }
}
```

---

#### `skill registry add <url> [--name <name>] [--project]`

Appends a `RegistryRef` entry to `kaaroRC`. Writes to the global file by default; `--project` writes to `.agents/kaaroRC`.

#### `skill registry remove <name> [--project]`

Removes the named `RegistryRef` from `kaaroRC`.

#### `skill registry list [--json]`

Lists all configured registries from the merged `kaaroRC`, annotated with reachability status.

---

## 10. Agent Harness Integration

This section is informative. It describes how an agent harness SHOULD consume skills conformant with this specification.

### 10.1 Discovery

At session start, the harness SHOULD scan each configured skill path for subdirectories containing a `SKILL.md` file. Each discovered `SKILL.md` is a candidate for loading.

### 10.2 Loading

The harness SHOULD inject the full content of each loaded `SKILL.md` into the agent's system context. The harness SHOULD respect the `platforms` field: if `platforms` is present and does not contain the harness's identifier, the skill SHOULD be skipped.

### 10.3 Tool Allowlisting

If the `allowed-tools` frontmatter field is present, the harness SHOULD restrict the agent's available tools to the listed set during a skill invocation. The harness MAY expand the allowlist if the user explicitly grants additional permissions.

### 10.4 Invocation

The harness SHOULD surface each loaded skill's `invocation` string as a triggerable action. When the user or model invokes `/<name>`, the harness provides the skill's content as the active instruction set for that turn.

### 10.5 Platform Identifier Registry

Platform identifiers used in the `platforms` field SHOULD be registered to avoid collisions. Known identifiers:

| Identifier | Harness |
|---|---|
| `claude-code` | Anthropic Claude Code CLI and desktop app |
| `copilot` | GitHub Copilot workspace agents |
| `cursor` | Cursor editor rules engine |
| `aider` | Aider CLI |

Harness authors SHOULD use a namespaced identifier of the form `<org>/<product>` for new harnesses not listed above.

---

## 11. Security Considerations

### 11.1 Registry Trust

Registries are content-served over the network. A conformant Client MUST NOT execute any code from a registry manifest. Clients MUST treat `registry.json` as data only.

### 11.2 Skill Content Execution

`SKILL.md` files are natural language documents loaded into an agent's context window. They do not contain executable code by specification. However, a malicious skill could attempt to inject instructions that override the agent's behaviour. Users SHOULD only install skills from registries they trust.

### 11.3 Credential Handling

`SKILL.md` files and `registry.json` MUST NOT contain API keys, tokens, passwords, or other credentials. Clients SHOULD warn if frontmatter fields contain strings that match common credential patterns (e.g., `sk-...`, `ghp_...`).

### 11.4 Dependency Confusion

Scoped names (`@registry/name`) bind to a specific registry. Unscoped names resolve through the full chain and are vulnerable to a dependency confusion attack if a malicious registry is inserted earlier in the chain. Users SHOULD prefer scoped names for security-sensitive dependencies.

### 11.5 Private Registry Access

Clients that access private registries MUST transmit credentials only over encrypted transports (HTTPS). Credentials MUST NOT be stored in `registry.json` or `kaaroRC`.

---

## 12. Privacy Considerations

### 12.1 Telemetry

This specification does not require or define telemetry. Implementations that collect usage data MUST disclose this to users and provide an opt-out mechanism.

### 12.2 Registry Fetch Leakage

Fetching a registry manifest reveals the client's IP address to the registry host. Users operating in environments where this is a concern SHOULD use a proxy or host private mirrors of registries they depend on.

### 12.3 Skill Content

`SKILL.md` files are loaded into an agent's context window. If the agent sends context to a remote model provider, the skill content is transmitted to that provider. Users SHOULD not include personal information in skill files intended for distribution.

---

## 13. Non-Goals

- **Not a secret manager.** Credentials do not belong in `SKILL.md` or `registry.json`.
- **Not a runtime.** This specification governs skill files and registry metadata. It does not define how an agent executes a skill, makes LLM calls, or handles tool use.
- **Not a version control system.** Git handles version history for git-tracked skills. The registry handles versioning for untracked skills. This specification does not replace either.
- **Not agent-specific.** The `platforms` field is advisory. The formats defined here are usable by any agent harness that reads files from a directory.
- **Not a centralised authority.** Any conformant registry is equal in standing. There is no root registry or required dependency on any specific host.

---

## 14. Open Issues

| # | Status | Description |
|---|---|---|
| 1 | **Open** | **Multi-file install manifest:** When a skill has supporting files (`sop-reference.md`, `examples/`), what is the authoritative file list? Should `registry.json` enumerate all files, or should a per-skill `skill.json` manifest list them? |
| 2 | **Open** | **Publish automation:** Should `skill publish` optionally clone the registry repo, edit `registry.json`, and open a PR? Or is manual copy-paste always required for human review? |
| 3 | **Open** | **Platform abstraction layer:** Should the registry distinguish skills by platform at a structural level, or is `platforms[]` advisory metadata sufficient? Does cross-platform skill adaptation (e.g., Claude instructions → Copilot instructions) belong in this spec or in a transform layer? |
| 4 | **Open** | **Versioning for fully untracked skills:** If a skill is neither git-tracked nor in any registry, who owns its version? Should the client maintain a local version log? |
| 5 | **Open** | **Conflict resolution policy:** When a global skill and a project skill share the same name, project wins (current behaviour). Should the client warn? Should `skill list` show both with a conflict marker? |
| 6 | **Open** | **Scoped name in frontmatter:** Should `SKILL.md` support a `registry: kaaro` frontmatter field to make its intended registry explicit, aiding `skill publish` validation? |
| 7 | **Open** | **Entry point filename convention:** The spec recommends `SKILL.md` but different harnesses use `AGENT.md`, `AGENTS.md`, `.cursorrules`, etc. Should the spec define a mapping from `platforms[]` to expected filenames, so a client can generate the right filename on install? Or should filename always be opaque (registry-declared via `entry`) with no convention enforced? |

---

## 15. References

### Normative References

| Tag | Reference |
|---|---|
| [RFC 2119] | Bradner, S., "Key words for use in RFCs to Indicate Requirement Levels", BCP 14, RFC 2119, March 1997. https://datatracker.ietf.org/doc/html/rfc2119 |
| [RFC 8259] | Bray, T., "The JavaScript Object Notation (JSON) Data Interchange Format", RFC 8259, December 2017. https://datatracker.ietf.org/doc/html/rfc8259 |
| [SEMVER] | Preston-Werner, T., "Semantic Versioning 2.0.0". https://semver.org/ |
| [YAML 1.2] | Ben-Kiki, O., Evans, C., Döt Net, I., "YAML Ain't Markup Language Version 1.2". https://yaml.org/spec/1.2/ |

### Informative References

| Tag | Reference |
|---|---|
| [CLAUDE-CODE] | Anthropic, "Claude Code Documentation". https://docs.anthropic.com/claude-code |
| [OPENAPI] | OpenAPI Initiative, "OpenAPI Specification v3.1.0". https://spec.openapis.org/oas/v3.1.0 |
| [RFC 8174] | Leiba, B., "Ambiguity of Uppercase vs Lowercase in RFC 2119 Key Words", RFC 8174. https://datatracker.ietf.org/doc/html/rfc8174 |

---

*Copyright 2026 Kartik Arora. This document is made available under a Creative Commons Attribution 4.0 International License.*
