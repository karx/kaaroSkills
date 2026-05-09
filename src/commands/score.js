'use strict';
const fs   = require('fs');
const path = require('path');
const os   = require('os');
const chalk = require('chalk');

const { discover, parseFrontmatter } = require('../core/discovery');
const { load: loadRC }               = require('../core/rc');

// ── Constants ─────────────────────────────────────────────────────────────────

const SCORE_MAX = { spec: 30, toolHygiene: 30, usageHealth: 25, registry: 15 };

const VERBS = new Set([
  'add','analyze','apply','audit','bootstrap','build','capture','check',
  'clean','convert','create','debug','deploy','detect','discover','document',
  'edit','emit','enable','encode','enforce','export','extract','fetch',
  'generate','get','handle','import','initialize','inspect','install',
  'list','load','lint','manage','migrate','monitor','parse','process',
  'publish','read','refactor','remove','render','run','scaffold','score',
  'search','set','show','sync','test','track','transform','update',
  'validate','visualize','write',
]);

const SEMVER_RE = /^\d+\.\d+\.\d+/;
const SLUG_RE   = /^[a-z0-9-]+$/;

// ── Helpers ───────────────────────────────────────────────────────────────────

function tryReadJSON(filePath) {
  try { return JSON.parse(fs.readFileSync(filePath, 'utf8')); } catch { return null; }
}

function parseTools(fm) {
  const raw = fm['allowed-tools'];
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(s => s.trim()).filter(Boolean);
  return raw.split(',').map(s => s.trim()).filter(Boolean);
}

function loadRegistryCaches() {
  const cacheDir = path.join(os.homedir(), '.agents', 'cache');
  if (!fs.existsSync(cacheDir)) return [];
  return fs.readdirSync(cacheDir)
    .filter(f => f.endsWith('.json'))
    .map(f => tryReadJSON(path.join(cacheDir, f))?.data)
    .filter(d => d?.skills);
}

function loadSessionsData(sessionsPath) {
  if (!sessionsPath) return null;
  const data = tryReadJSON(sessionsPath);
  if (!data) {
    process.stderr.write(chalk.yellow(`  ⚠ --sessions: file not found or invalid JSON: ${sessionsPath}\n`));
  }
  return data;
}

function loadSignalsData(sessionsPath) {
  if (!sessionsPath) return null;
  return tryReadJSON(path.join(path.dirname(sessionsPath), 'signals-data.json'));
}

// ── Dimension: SPEC (max 30) ──────────────────────────────────────────────────

function scoreSpec(fm, folderName) {
  const issues = [];
  let score = 0;

  if (!fm.name) {
    issues.push({ sev: 'HIGH', msg: '`name` field missing from frontmatter' });
  } else {
    score += 3;
    if (!SLUG_RE.test(fm.name)) {
      issues.push({ sev: 'HIGH', msg: `\`name\` "${fm.name}" is not a valid slug [a-z0-9-]` });
    } else {
      score += 2;
      if (fm.name !== folderName) {
        issues.push({ sev: 'HIGH', msg: `\`name\` "${fm.name}" does not match folder name "${folderName}"` });
      }
    }
  }

  if (!fm.description) {
    issues.push({ sev: 'HIGH', msg: '`description` missing — Claude uses this for skill auto-selection' });
  } else {
    score += 5;
    const desc = String(fm.description).replace(/^["']|["']$/g, '');
    if (desc.length > 200) {
      issues.push({ sev: 'MEDIUM', msg: `\`description\` is ${desc.length} chars — exceeds 200 char limit` });
    } else {
      score += 2;
    }
    const firstWord = desc.split(/\s+/)[0].toLowerCase().replace(/[^a-z]/g, '');
    if (!VERBS.has(firstWord)) {
      issues.push({ sev: 'LOW', msg: `\`description\` should start with a verb (starts with "${desc.split(/\s+/)[0]}")` });
    } else {
      score += 3;
    }
  }

  if (!fm.version) {
    issues.push({ sev: 'MEDIUM', msg: '`version` missing — needed for registry comparison and `skill status`' });
  } else if (!SEMVER_RE.test(String(fm.version))) {
    issues.push({ sev: 'MEDIUM', msg: `\`version\` "${fm.version}" is not valid semver (x.y.z)` });
  } else {
    score += 5;
  }

  if (!fm['allowed-tools']) {
    issues.push({ sev: 'MEDIUM', msg: '`allowed-tools` not declared — harnesses cannot enforce a tool allowlist' });
  } else {
    score += 5;
  }

  if (!fm['argument-hint']) {
    issues.push({ sev: 'LOW', msg: '`argument-hint` not set — helps users understand expected inputs' });
  } else {
    score += 2;
  }

  if (!fm.platforms) {
    issues.push({ sev: 'LOW', msg: '`platforms` not declared — skill will load in all harnesses' });
  } else {
    score += 2;
  }

  if (!fm.scope) {
    issues.push({ sev: 'LOW', msg: '`scope` not declared — defaults to global, may be unintentional' });
  } else {
    score += 1;
  }

  return { score: Math.min(score, SCORE_MAX.spec), max: SCORE_MAX.spec, issues };
}

// ── Dimension: REGISTRY (max 15) ─────────────────────────────────────────────

function scoreRegistry(skillName, fm, registryCaches) {
  if (!registryCaches.length) {
    return { score: null, max: SCORE_MAX.registry, issues: [],
      note: 'No registry cache — run `skill sync` or add a registry' };
  }

  const issues = [];
  let score = 0;

  const entry = registryCaches.flatMap(m => m.skills || []).find(s => s.name === skillName);

  if (!entry) {
    issues.push({ sev: 'MEDIUM', msg: 'Not registered in any known registry (local-only skill)' });
    return { score, max: SCORE_MAX.registry, issues };
  }

  score += 5;

  const localVer    = String(fm.version || '');
  const registryVer = String(entry.version || '');
  if (!localVer) {
    issues.push({ sev: 'MEDIUM', msg: 'Cannot compare versions — `version` not set in frontmatter' });
  } else if (localVer !== registryVer) {
    const lp = localVer.split('.').map(Number);
    const rp = registryVer.split('.').map(Number);
    const behind = rp.some((v, i) => v > (lp[i] || 0));
    issues.push({ sev: behind ? 'MEDIUM' : 'LOW',
      msg: behind
        ? `Local ${localVer} is behind registry ${registryVer} — run \`skill sync ${skillName}\``
        : `Local ${localVer} is ahead of registry ${registryVer} — run \`skill publish\`` });
  } else {
    score += 5;
  }

  if (!entry.tags?.length) {
    issues.push({ sev: 'LOW', msg: 'No tags in registry entry — reduces discoverability via `skill list --tag`' });
  } else {
    score += 3;
  }

  if (!entry.platforms?.length) {
    issues.push({ sev: 'LOW', msg: 'No `platforms` in registry entry — skill loads in all harnesses' });
  } else {
    score += 2;
  }

  return { score: Math.min(score, SCORE_MAX.registry), max: SCORE_MAX.registry, issues };
}

// ── Dimension: TOOL HYGIENE (max 30) — requires sessions-data.json ───────────

function scoreToolHygiene(fm, attribution) {
  if (!attribution) {
    return { score: null, max: SCORE_MAX.toolHygiene, issues: [],
      note: 'Provide --sessions <sessions-data.json> from kaaroSessions for tool hygiene scoring' };
  }

  const issues = [];
  let score = SCORE_MAX.toolHygiene;
  const declared = new Set(parseTools(fm));
  const observed = new Set(Object.keys(attribution.tools || {}));

  if (!declared.size) {
    issues.push({ sev: 'MEDIUM', msg: '`allowed-tools` empty — cannot verify tool hygiene' });
    score -= 10;
  }

  for (const t of [...observed].filter(t => !declared.has(t))) {
    const calls = attribution.tools[t] || 0;
    issues.push({ sev: 'HIGH', msg: `\`${t}\` used ${calls}x in sessions but absent from \`allowed-tools\`` });
    score = Math.max(0, score - 5);
  }

  for (const t of [...declared].filter(t => !observed.has(t))) {
    issues.push({ sev: 'LOW', msg: `\`${t}\` declared in \`allowed-tools\` but never observed in sessions` });
    score = Math.max(0, score - 2);
  }

  if (attribution.errors > 0) {
    const rate = attribution.tool_calls > 0
      ? (attribution.errors / attribution.tool_calls * 100).toFixed(0) : 100;
    issues.push({ sev: rate > 20 ? 'HIGH' : 'MEDIUM',
      msg: `${attribution.errors} tool error(s) across sessions (${rate}% error rate)` });
    score = Math.max(0, score - Math.min(10, attribution.errors * 2));
  }

  return { score: Math.min(score, SCORE_MAX.toolHygiene), max: SCORE_MAX.toolHygiene, issues };
}

// ── Dimension: USAGE HEALTH (max 25) — requires sessions-data.json ───────────

function scoreUsageHealth(skillName, sessionsData, signalsData) {
  if (!sessionsData) {
    return { score: null, max: SCORE_MAX.usageHealth, issues: [],
      note: 'Provide --sessions <sessions-data.json> from kaaroSessions for usage health scoring' };
  }

  const issues = [];
  let score = 0;

  const skillSessions = (sessionsData.sessions || [])
    .filter(s => (s.skills || []).includes(skillName));

  const invocationCount = (sessionsData.rollup?.skills || [])
    .find(s => s.name === skillName)?.count ?? skillSessions.length;

  if (invocationCount === 0) {
    issues.push({ sev: 'MEDIUM', msg: 'Never invoked in any recorded session' });
  } else {
    score += 5;
    if (invocationCount >= 5) {
      score += 5;
    } else {
      issues.push({ sev: 'LOW', msg: `Invoked only ${invocationCount} time(s) — low confidence in health metrics` });
    }
  }

  if (skillSessions.length > 0) {
    const totalCalls  = skillSessions.reduce((n, s) => n + (s.tool_calls  || 0), 0);
    const totalErrors = skillSessions.reduce((n, s) => n + (s.tool_errors || 0), 0);
    if (totalCalls > 0) {
      const errorRate = totalErrors / totalCalls;
      if (errorRate < 0.10) {
        score += 5;
      } else {
        issues.push({ sev: errorRate > 0.3 ? 'HIGH' : 'MEDIUM',
          msg: `Tool error rate ${(errorRate * 100).toFixed(0)}% in sessions where skill was active` });
      }
    }

    const avgCache = skillSessions.reduce((n, s) => n + (s.cache_hit_rate || 0), 0) / skillSessions.length;
    if (avgCache >= 50) {
      score += 5;
    } else {
      issues.push({ sev: 'LOW', msg: `Average cache hit rate ${avgCache.toFixed(0)}% — below 50% optimum` });
    }
  }

  if (signalsData?.signals) {
    const mySignals = (signalsData.signals || [])
      .filter(s => s.context?.skill === skillName || s.skill === skillName);
    if (mySignals.length === 0) {
      score += 5;
    } else {
      const hasAlert = mySignals.some(s => s.signal === 'ALERT' || s.signal === 'ANOMALY');
      issues.push({ sev: hasAlert ? 'HIGH' : 'MEDIUM',
        msg: `${mySignals.length} policy signal(s): ${mySignals.map(s => s.rule_id).join(', ')}` });
    }
  } else {
    score += 5;
  }

  return { score: Math.min(score, SCORE_MAX.usageHealth), max: SCORE_MAX.usageHealth, issues };
}

// ── Overall + grade ───────────────────────────────────────────────────────────

function computeOverall(dims) {
  const scored = Object.values(dims).filter(d => d.score !== null);
  if (!scored.length) return null;
  const pts = scored.reduce((n, d) => n + d.score, 0);
  const max = scored.reduce((n, d) => n + d.max,   0);
  return max > 0 ? Math.round(pts / max * 100) : 0;
}

function grade(score) {
  if (score === null) return '?';
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 60) return 'C';
  if (score >= 45) return 'D';
  return 'F';
}

// ── Score one skill ───────────────────────────────────────────────────────────

function scoreSkill(localSkill, sessionsData, signalsData, registryCaches) {
  const fm         = localSkill ? parseFrontmatter(fs.readFileSync(localSkill.entryPath, 'utf8')) : {};
  const folderName = localSkill ? path.basename(localSkill.path) : (fm.name || '');
  const skillName  = fm.name || folderName;

  // Build tool attribution from sessions-data if available (W-OBS-02 shape)
  const attribution = sessionsData
    ? (sessionsData.sessions || [])
        .flatMap(s => Object.entries(s.skill_attribution || {}))
        .filter(([k]) => k === skillName)
        .reduce((acc, [, v]) => {
          acc.tool_calls += v.tool_calls || 0;
          acc.errors     += v.errors     || 0;
          for (const [t, c] of Object.entries(v.tools || {}))
            acc.tools[t] = (acc.tools[t] || 0) + c;
          return acc;
        }, { tool_calls: 0, errors: 0, tools: {} })
    : null;

  const hasAttribution = attribution &&
    (attribution.tool_calls > 0 || Object.keys(attribution.tools).length > 0);

  const dims = {
    spec:        scoreSpec(fm, folderName),
    toolHygiene: scoreToolHygiene(fm, hasAttribution ? attribution : null),
    usageHealth: scoreUsageHealth(skillName, sessionsData, signalsData),
    registry:    scoreRegistry(skillName, fm, registryCaches),
  };

  const overall = computeOverall(dims);

  return {
    name:    skillName,
    path:    localSkill?.path ?? null,
    scope:   localSkill?.scope ?? null,
    version: fm.version ?? null,
    overall,
    grade:   grade(overall),
    dims: Object.fromEntries(
      Object.entries(dims).map(([k, d]) => [k, { score: d.score, max: d.max, note: d.note ?? null }])
    ),
    issues: Object.values(dims).flatMap(d => d.issues),
  };
}

// ── Formatting ────────────────────────────────────────────────────────────────

function dimBar(score, max) {
  if (score === null) return chalk.dim('·····  ');
  const fill = Math.round((score / max) * 5);
  const bar  = chalk.green('█').repeat(fill) + chalk.dim('░').repeat(5 - fill);
  return `${String(score).padStart(2)}/${max} ${bar}`;
}

function gradeChalk(g) {
  if (g === 'A' || g === 'B') return chalk.green(g);
  if (g === 'C' || g === 'D') return chalk.yellow(g);
  if (g === 'F') return chalk.red(g);
  return chalk.dim(g);
}

function sevChalk(sev) {
  if (sev === 'HIGH')   return chalk.red(sev.padEnd(6));
  if (sev === 'MEDIUM') return chalk.yellow(sev.padEnd(6));
  return chalk.dim(sev.padEnd(6));
}

const col = (s, w) => String(s ?? '—').padEnd(w);

function printTable(scores, detail) {
  const sorted = [...scores].sort((a, b) => (b.overall ?? -1) - (a.overall ?? -1));

  console.error('');
  console.error(
    col('Skill', 26) + col('Grade', 8) + col('Overall', 9) +
    col('Spec 30', 12) + col('Tools 30', 12) + col('Usage 25', 12) + col('Reg. 15', 10)
  );
  console.error('─'.repeat(89));

  for (const s of sorted) {
    const g       = s.grade;
    const overall = s.overall !== null ? `${s.overall}%` : '—';
    console.error(
      col(s.name, 26) +
      gradeChalk(g).padEnd(8) +
      col(overall, 9) +
      dimBar(s.dims.spec.score,        s.dims.spec.max) + '  ' +
      dimBar(s.dims.toolHygiene.score, s.dims.toolHygiene.max) + '  ' +
      dimBar(s.dims.usageHealth.score, s.dims.usageHealth.max) + '  ' +
      dimBar(s.dims.registry.score,    s.dims.registry.max)
    );

    if (detail && s.issues.length) {
      const ordered = [...s.issues].sort((a, b) =>
        (['HIGH','MEDIUM','LOW'].indexOf(a.sev)) - (['HIGH','MEDIUM','LOW'].indexOf(b.sev))
      );
      for (const issue of ordered) {
        console.error(`  ${sevChalk(issue.sev)}  ${issue.msg}`);
      }
      console.error('');
    }
  }

  console.error('─'.repeat(89));

  const withScore = scores.filter(s => s.overall !== null);
  if (withScore.length) {
    const avg = Math.round(withScore.reduce((n, s) => n + s.overall, 0) / withScore.length);
    console.error(`\n${scores.length} skill(s)  ·  Average: ${avg}%  ·  Grade: ${gradeChalk(grade(avg))}\n`);
  }

  const notes = [...new Set(
    Object.values(scores.flatMap(s => Object.values(s.dims))).map(d => d?.note).filter(Boolean)
  )];
  if (notes.length) {
    console.error('Notes:');
    for (const n of notes) console.error(`  · ${n}`);
    console.error('');
  }
}

// ── Command ───────────────────────────────────────────────────────────────────

async function scoreCommand(name, options) {
  const rc             = loadRC();
  const localSkills    = discover(rc);
  const registryCaches = loadRegistryCaches();
  const sessionsData   = loadSessionsData(options.sessions);
  const signalsData    = loadSignalsData(options.sessions);

  // Union: skills on disk + skills seen in sessions rollup
  const allNames = new Set([
    ...localSkills.map(s => s.name),
    ...(sessionsData?.rollup?.skills?.map(s => s.name) ?? []),
  ]);

  if (name) {
    if (!allNames.has(name)) {
      console.error(chalk.red(`  ✗ '${name}' not found in skill paths or session data`));
      process.exit(1);
    }
    allNames.clear();
    allNames.add(name);
  }

  if (!allNames.size) {
    console.error(chalk.yellow('  No skills found. Install skills or provide --sessions.'));
    process.exit(1);
  }

  const skillMap = new Map(localSkills.map(s => [s.name, s]));

  const scores = [...allNames].map(n =>
    scoreSkill(skillMap.get(n) ?? null, sessionsData, signalsData, registryCaches)
  );

  if (options.json) {
    process.stdout.write(JSON.stringify({ generated_at: new Date().toISOString(), scores }, null, 2) + '\n');
    return;
  }

  printTable(scores, options.detail);
}

module.exports = { scoreCommand };
