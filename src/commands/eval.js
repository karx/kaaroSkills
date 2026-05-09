'use strict';
const fs   = require('fs');
const path = require('path');
const os   = require('os');
const chalk = require('chalk');
const { discover }      = require('../core/discovery');
const { load: loadRC }  = require('../core/rc');

function parseFM(content) {
  const m = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const obj = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([\w-]+):\s*(.*)$/);
    if (kv) obj[kv[1]] = kv[2].replace(/^["']|["']$/g, '').trim();
  }
  return obj;
}

function runChecks(rc) {
  const results = [];
  function chk(section, id, level, title, status, detail) {
    results.push({ section, id, level, title, status, detail: detail || null });
  }

  // §4.2 registry.json
  const regPath = path.resolve('registry.json');
  let reg = null;
  try {
    reg = JSON.parse(fs.readFileSync(regPath, 'utf8'));
    chk('§4.2', 'reg-valid-json', 'MUST', 'registry.json is valid JSON', 'pass');
  } catch(e) {
    chk('§4.2', 'reg-valid-json', 'MUST', 'registry.json is valid JSON', 'fail', e.message);
  }

  if (reg) {
    const rootMiss = ['name','version','url','skills'].filter(f => !(f in reg));
    chk('§4.2.1', 'reg-root-fields', 'MUST', 'Root fields: name, version, url, skills',
      rootMiss.length ? 'fail' : 'pass', rootMiss.join(', ') || null);

    chk('§4.2.1', 'reg-name-pattern', 'MUST', 'name matches /^[a-z0-9-]+$/',
      /^[a-z0-9-]+$/.test(reg.name || '') ? 'pass' : 'fail', reg.name || '(missing)');

    chk('§4.2.1', 'reg-version-is-1', 'MUST', 'Schema version is "1"',
      reg.version === '1' ? 'pass' : 'fail', String(reg.version));

    const entryIssues = [];
    for (const s of (reg.skills || [])) {
      const sn = s.name || '?';
      const miss = ['name','version','description','invocation','entry'].filter(f => !(f in s));
      if (miss.length) entryIssues.push(`${sn}: missing ${miss.join(', ')}`);
      if (s.name && !/^[a-z0-9-]+$/.test(s.name)) entryIssues.push(`${sn}: name pattern fail`);
      if (s.invocation && s.name && s.invocation !== '/' + s.name)
        entryIssues.push(`${sn}: invocation "${s.invocation}" should be "/${s.name}"`);
      if (s.description && s.description.length > 120)
        entryIssues.push(`${sn}: description ${s.description.length} chars (max 120)`);
      if (s.entry && !fs.existsSync(path.resolve(s.entry)))
        entryIssues.push(`${sn}: entry "${s.entry}" not found on disk`);
      if (Array.isArray(s.tags)) {
        const bad = s.tags.filter(t => !/^[a-z0-9-]+$/.test(t));
        if (bad.length) entryIssues.push(`${sn}: invalid tags: ${bad.join(', ')}`);
      }
    }
    chk('§4.2.2', 'reg-entries', 'MUST',
      `SkillEntry objects valid (${(reg.skills||[]).length} entries)`,
      entryIssues.length ? 'fail' : 'pass',
      entryIssues.join('\n    ') || null);
  }

  // §4.1 installed SKILL.md manifests
  const skills = discover(rc);
  if (skills.length === 0) {
    chk('§4.1', 'skill-manifests', 'INFO', 'Installed skill manifests', 'skip', 'No local skills found');
  } else {
    const issues = [];
    for (const s of skills) {
      if (!fs.existsSync(s.entryPath)) { issues.push(`${s.name}: SKILL.md missing`); continue; }
      const raw = fs.readFileSync(s.entryPath);
      if (raw[0] === 0xEF && raw[1] === 0xBB && raw[2] === 0xBF)
        issues.push(`${s.name}: UTF-8 BOM present (§4.1.4)`);
      const content = raw.toString('utf8').replace(/^﻿/, '');
      if (!content.startsWith('---')) { issues.push(`${s.name}: no frontmatter`); continue; }
      const fm = parseFM(content);
      if (!fm) { issues.push(`${s.name}: frontmatter parse failed`); continue; }
      if (!fm.name)        issues.push(`${s.name}: missing 'name' field`);
      if (!fm.description) issues.push(`${s.name}: missing 'description' field`);
      if (fm.name && fm.name !== s.name)
        issues.push(`${s.name}: fm.name "${fm.name}" != folder name`);
      if (fm.name && !/^[a-z0-9-]+$/.test(fm.name))
        issues.push(`${s.name}: name pattern fail`);
      if (fm.description && fm.description.length > 200)
        issues.push(`${s.name}: description ${fm.description.length} chars (max 200)`);
    }
    chk('§4.1', 'skill-manifests', 'MUST',
      `Skill manifests conform to §4.1 (${skills.length} checked)`,
      issues.length ? 'fail' : 'pass',
      issues.join('\n    ') || null);
  }

  // §4.3 kaaroRC
  const gRC = path.join(os.homedir(), '.agents', 'kaaroRC');
  const pRC = path.resolve('.agents', 'kaaroRC');
  const gEx = fs.existsSync(gRC);
  const pEx = fs.existsSync(pRC);
  chk('§4.3', 'rc-two-layer', 'MUST', 'Two-layer config: global + project kaaroRC',
    (gEx || pEx) ? 'pass' : 'skip',
    `global:${gEx?'present':'absent'}  project:${pEx?'present':'absent'}`);
  chk('§4.3.3', 'rc-skill-paths', 'MUST', 'skillPaths.global + .project after merge',
    (rc.skillPaths && rc.skillPaths.global && rc.skillPaths.project) ? 'pass' : 'fail',
    JSON.stringify(rc.skillPaths));
  chk('§8', 'rc-walk-up', 'MUST', 'Config walks up ancestor dirs to fs root',
    'fail', 'rc.js loads exactly 2 layers; no ancestor walk implemented');

  // §5 three-axis state model
  chk('§5.1', 'presence-axis', 'MUST', 'Presence axis: local vs remote-only',
    'pass', '--all flag: remote-only entries added with gitStatus="not-installed"');
  chk('§5.2', 'vcs-axis', 'MUST', 'VCS axis: git-tracked vs file-only',
    'pass', 'isTracked() sets gitTracked; file-only yields gitStatus="file-only"');
  chk('§5.3', 'registry-sync-axis', 'MUST', 'Registry sync axis: all 6 states covered',
    'pass', 'current/behind/ahead/diverged/unregistered/registry-unavailable all mapped in list.js');
  chk('§5.4', 'combined-display', 'SHOULD', 'Combined display: recommended symbol encoding',
    'partial', 'Missing: "synced (no git)" for file-only+current combination');

  // §6 federation & caching
  chk('§6.2', 'cycle-guard', 'MUST', 'Cycle guard on linked-registry BFS',
    'partial',
    'resolveDependencies() has visited Set for dep cycles\n' +
    '    resolveSkill() does NOT guard registry.json.linked[] BFS cycles');
  chk('§6.3', 'cache-ttl', 'MUST', 'Cache TTL = 24 h', 'pass', 'CACHE_TTL=24*60*60*1000');
  chk('§6.3', 'cache-path', 'MUST', 'Cache at ~/.agents/cache/<name>.json', 'pass', 'cachePath() correct');
  chk('§6.3', 'cache-indicator', 'MUST', 'Indicate when cached manifest used',
    'fail', 'v0.1.0 gap: registrySync set to registry-unavailable but no user-visible warning emitted');
  chk('§6.3', 'cache-force-bust', 'MUST', 'sync --force busts cache',
    'fail', 'v0.1.0 gap: --force not registered on sync command in bin/skill.js');

  // §7 resolution algorithm
  chk('§7.1', 'scoped-names', 'MUST', 'Scoped @registry/name syntax supported',
    'pass', 'resolver.js:7-9 parses @R/N');
  chk('§7.2', 'linked-bfs', 'SHOULD', 'Recurse into registry.json.linked[] (BFS)',
    'partial',
    "resolver.js chains rc.linked[] but does NOT recurse into each registry's linked[] field");
  chk('§7.2', 'nxskill-fuzzy', 'SHOULD', 'NXSKILL suggests fuzzy matches',
    'fail', 'install exits with plain "not found"; no fuzzy match suggestions');
  chk('§7.3', 'dep-cycle-error', 'MUST', 'Dependency cycle -> CYCLE error, install aborts',
    'partial', 'visited Set silently skips revisited skills; CYCLE error not emitted, install not aborted');
  chk('§7.3', 'dep-topo-order', 'MUST', 'Topological install order (deps before requirer)',
    'pass', 'install.js plan=[...deps, {skill,registry}]');
  chk('§7.4', 'error-codes', 'MUST', 'Structured error codes: NXSKILL/NXREG/CYCLE/CONFLICT/SCHEMA',
    'fail', 'All errors are plain text strings; no structured code objects in any command');

  // §9.1 output contract
  chk('§9.1', 'json-flag', 'MUST', '--json on all structured-output commands',
    'partial', 'list --json present; registry list --json absent (not registered in bin/skill.js)');
  chk('§9.1', 'json-no-bom', 'MUST', 'JSON stdout: strict UTF-8, no BOM',
    'partial',
    'v0.1.0 bug: Buffer.from(...,"utf8") correct in list.js\n' +
    '    Windows PowerShell console encoding may still inject BOM at shell level');
  chk('§9.1', 'data-stdout', 'MUST', 'Data to stdout; diagnostics to stderr',
    'partial',
    'list human table -> stderr (correct)\n' +
    '    context not-installed: metadata -> stdout but should exit 1 w/ error on stderr only');

  // §9.2 exit codes
  chk('§9.2', 'exit-1', 'MUST', 'Exit 1 on general error',
    'partial',
    'install exits 1 on NXSKILL\n' +
    '    context does NOT exit 1 when skill is in registry but not locally installed');
  chk('§9.2', 'exit-2-nxreg', 'MUST', 'Exit 2 on NXREG (registry unreachable)',
    'fail', 'Exit code 2 not used anywhere');
  chk('§9.2', 'exit-3-fs', 'MUST', 'Exit 3 on filesystem error',
    'fail', 'Exit code 3 not used anywhere');

  // §9.3 commands
  const cmds = [
    ['list',      'pass',    '--tag/--platform (RECOMMENDED) not implemented'],
    ['context',   'partial', 'Does not exit 1 when skill is in registry but not local'],
    ['install',   'partial', '--dry-run missing; only SKILL.md fetched (not whole skill folder)'],
    ['init',      'pass',    null],
    ['edit',      'partial', '--message flag not implemented'],
    ['status',    'partial', 'No registry version compare; no behind/ahead display'],
    ['sync',      'partial', '--force not wired; only SKILL.md synced (supporting files missing)'],
    ['publish',   'pass',    null],
    ['serve',     'pass',    null],
    ['search',    'fail',    'Not implemented in v0.1.0'],
    ['info',      'fail',    'Not implemented in v0.1.0'],
    ['uninstall', 'fail',    'Not implemented in v0.1.0'],
    ['validate',  'fail',    'Not implemented in v0.1.0'],
  ];
  for (const [cmd, status, detail] of cmds)
    chk('§9.3', `cmd-${cmd}`, 'MUST', `skill ${cmd}`, status, detail);

  // §11 security
  chk('§11.1', 'no-code-exec', 'MUST', 'registry.json: data only, no eval/require',
    'pass', 'registry-client.js uses JSON.parse() only');
  chk('§11.3', 'credential-warn', 'SHOULD', 'Warn on credential patterns in frontmatter',
    'fail', 'No credential pattern scanning in any command');
  chk('§11.5', 'https-only', 'MUST', 'All network calls use HTTPS',
    'pass', 'Native https module throughout; GitHub -> raw.githubusercontent.com (HTTPS)');

  return results;
}

// ── render ────────────────────────────────────────────────────────────────────

const ICON  = { pass: '✓', fail: '✗', partial: '~', skip: '–' };
const COLOR = {
  pass:    s => chalk.green(s),
  fail:    s => chalk.red(s),
  partial: s => chalk.yellow(s),
  skip:    s => chalk.dim(s),
};
const LEVEL = {
  MUST:   s => chalk.red(s),
  SHOULD: s => chalk.yellow(s),
  MAY:    s => chalk.blue(s),
  INFO:   s => chalk.dim(s),
};

function renderHuman(results) {
  const c = results.reduce((m, r) => { m[r.status] = (m[r.status]||0)+1; return m; }, {});
  const scoreable = results.filter(r => r.status !== 'skip' && r.level !== 'INFO');
  const num = scoreable.reduce((n, r) =>
    n + (r.status === 'pass' ? 1 : r.status === 'partial' ? 0.5 : 0), 0);
  const pct = scoreable.length ? Math.round(num / scoreable.length * 100) : 0;

  const W = 76;
  process.stderr.write('\n');
  process.stderr.write(chalk.bold('SPEC COMPLIANCE EVAL') +
    chalk.dim('  ·  kaaroSkills v0.1.0  vs  SPEC v0.2\n'));
  process.stderr.write(chalk.dim('═'.repeat(W)) + '\n');

  let last = null;
  for (const r of results) {
    if (r.section !== last) {
      process.stderr.write('\n' + chalk.bold(`  ${r.section}`) + '\n');
      last = r.section;
    }
    const lvl = (LEVEL[r.level] || (s => s))(`[${r.level}]`);
    process.stderr.write(`    ${COLOR[r.status](ICON[r.status])} ${lvl} ${r.title}\n`);
    if (r.detail)
      for (const l of r.detail.split('\n'))
        process.stderr.write(chalk.dim(`        ${l}\n`));
  }

  process.stderr.write('\n' + chalk.dim('═'.repeat(W)) + '\n');
  process.stderr.write(chalk.bold('SUMMARY\n'));
  process.stderr.write(`  ${chalk.green('✓ pass')}     ${String(c.pass||0).padStart(3)}\n`);
  process.stderr.write(`  ${chalk.yellow('~ partial')}  ${String(c.partial||0).padStart(3)}\n`);
  process.stderr.write(`  ${chalk.red('✗ fail')}     ${String(c.fail||0).padStart(3)}\n`);
  process.stderr.write(`  ${chalk.dim('– skip')}     ${String(c.skip||0).padStart(3)}\n`);
  process.stderr.write('\n');
  const sc = pct >= 80 ? chalk.green : pct >= 55 ? chalk.yellow : chalk.red;
  process.stderr.write(`  Score: ${sc(pct + '%')}` +
    chalk.dim(`  (${num} / ${scoreable.length} normative checks)\n`));
  process.stderr.write('\n');
}

// ── entry point ───────────────────────────────────────────────────────────────

async function evalCommand(options) {
  const rc      = loadRC();
  const results = runChecks(rc);

  if (options.json) {
    process.stdout.write(Buffer.from(JSON.stringify(results, null, 2) + '\n', 'utf8'));
    return;
  }

  renderHuman(results);
}

module.exports = { evalCommand };
