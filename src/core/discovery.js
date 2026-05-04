'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');

function resolvePath(p) {
  if (!p) return null;
  if (p.startsWith('~')) return path.join(os.homedir(), p.slice(1));
  return path.resolve(p);
}

function parseFrontmatter(content) {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!match) return {};
  const result = {};
  for (const line of match[1].split('\n')) {
    const m = line.match(/^([\w-]+):\s*(.*)/);
    if (!m) continue;
    const raw = m[2].trim().replace(/^["']|["']$/g, '');
    if (raw.startsWith('[')) {
      try { result[m[1]] = JSON.parse(raw); } catch { result[m[1]] = raw; }
    } else {
      result[m[1]] = raw;
    }
  }
  return result;
}

function parseTools(fm) {
  const raw = fm['allowed-tools'];
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  return raw.split(',').map(s => s.trim()).filter(Boolean);
}

function scanSkillsDir(dir, scope) {
  const resolved = resolvePath(dir);
  if (!resolved || !fs.existsSync(resolved)) return [];

  const results = [];
  for (const entry of fs.readdirSync(resolved)) {
    const skillDir = path.join(resolved, entry);
    if (!fs.statSync(skillDir).isDirectory()) continue;
    const skillMd = path.join(skillDir, 'SKILL.md');
    if (!fs.existsSync(skillMd)) continue;
    const content = fs.readFileSync(skillMd, 'utf8');
    const fm = parseFrontmatter(content);
    results.push({
      name: fm.name || entry,
      description: fm.description || '',
      invocation: `/${fm.name || entry}`,
      argumentHint: fm['argument-hint'] || '',
      tools: parseTools(fm),
      version: fm.version || null,
      scope,
      path: skillDir,
      entryPath: skillMd,
    });
  }
  return results;
}

function scanCommandsDir(projectRoot) {
  const commandsDir = path.join(projectRoot, '.claude', 'commands');
  if (!fs.existsSync(commandsDir)) return [];
  const results = [];
  for (const file of fs.readdirSync(commandsDir)) {
    if (!file.endsWith('.md')) continue;
    const name = file.replace('.md', '');
    const filePath = path.join(commandsDir, file);
    const firstLine = fs.readFileSync(filePath, 'utf8').split('\n')[0].replace(/^#+\s*/, '');
    results.push({
      name,
      description: firstLine,
      invocation: `/${name}`,
      argumentHint: '$ARGUMENTS',
      tools: [],
      version: null,
      scope: 'command',
      path: filePath,
      entryPath: filePath,
    });
  }
  return results;
}

function discover(rc) {
  const skills = [
    ...scanSkillsDir(rc.skillPaths.global, 'global'),
    ...scanSkillsDir(path.join(process.cwd(), rc.skillPaths.project || '.claude/skills'), 'project'),
    ...scanCommandsDir(process.cwd()),
  ];

  // Deduplicate: project wins over global
  const seen = new Map();
  for (const s of skills) {
    if (!seen.has(s.name) || s.scope === 'project') seen.set(s.name, s);
  }
  return [...seen.values()];
}

module.exports = { discover, parseFrontmatter, resolvePath };
