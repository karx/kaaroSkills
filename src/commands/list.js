'use strict';
const chalk = require('chalk');
const { discover } = require('../core/discovery');
const { isTracked, getFileStatus } = require('../core/git');
const { fetchRegistry } = require('../core/registry-client');
const { load: loadRC } = require('../core/rc');

function col(s, n) { return String(s).padEnd(n).slice(0, n); }

function compareSemver(a, b) {
  const parse = v => (v || '0.0.0').split('.').map(Number);
  const [a1, a2, a3] = parse(a), [b1, b2, b3] = parse(b);
  return (a1 - b1) || (a2 - b2) || (a3 - b3);
}

// Maps the three-axis state model (§5 of SPEC) to a display string
function statusStr(gitStatus, registrySync) {
  if (gitStatus === 'not-installed') return chalk.dim('– not installed');
  const sync = {
    current:              chalk.green('✓ synced'),
    behind:               chalk.yellow('↓ behind'),
    ahead:                chalk.cyan('↑ ahead'),
    diverged:             chalk.yellow('~ diverged'),
    unregistered:         chalk.dim('? unregistered'),
    'registry-unavailable': chalk.dim('? (cached)'),
  }[registrySync] || chalk.dim('? unregistered');
  if (gitStatus === 'modified') return chalk.yellow('~ modified') + ' ' + chalk.dim('(uncommitted)');
  return sync;
}

async function listCommand(options) {
  const rc = loadRC();
  let skills = discover(rc);

  if (options.global)  skills = skills.filter(s => s.scope === 'global');
  if (options.project) skills = skills.filter(s => s.scope === 'project');

  // Enrich with VCS axis (§5.2)
  for (const s of skills) {
    s.gitTracked = isTracked(s.entryPath);
    s.gitStatus  = s.gitTracked ? getFileStatus(s.entryPath) : 'file-only';
    s.registrySync = 'unregistered'; // default; overwritten below if registry found
  }

  // Enrich with registry sync axis (§5.3) and find remote-only skills
  const registrySkills = [];
  if (options.all || options.registry) {
    for (const reg of rc.registries) {
      let manifest, fromCache = false;
      try {
        manifest = await fetchRegistry(reg);
      } catch {
        try { manifest = await fetchRegistry(reg, { force: false }); fromCache = true; } catch { continue; }
      }
      for (const rs of manifest.skills || []) {
        const local = skills.find(l => l.name === rs.name);
        if (local) {
          local.registryVersion = rs.version;
          local.registryName = reg.name;
          // Compute sync state
          if (fromCache) {
            local.registrySync = 'registry-unavailable';
          } else if (!local.version) {
            local.registrySync = 'unregistered';
          } else if (local.version === rs.version) {
            local.registrySync = 'current';
          } else {
            // Simple semver comparison
            const cmp = compareSemver(local.version, rs.version);
            local.registrySync = cmp < 0 ? 'behind' : cmp > 0 ? 'ahead' : 'diverged';
          }
        } else {
          registrySkills.push({
            ...rs, scope: 'registry', registryName: reg.name,
            gitStatus: 'not-installed', registrySync: null,
          });
        }
      }
    }
  }

  const all = [...skills, ...registrySkills];

  if (options.json) {
    process.stdout.write(Buffer.from(JSON.stringify(all, null, 2) + '\n', 'utf8'));
    return;
  }

  const err = (...a) => console.error(...a);

  err(chalk.bold('\nSKILLS'));
  err(chalk.dim('─'.repeat(92)));
  err(chalk.dim(col('NAME', 26) + col('SCOPE', 10) + col('INVOCATION', 28) + col('VER', 8) + 'STATUS'));
  err(chalk.dim('─'.repeat(92)));

  for (const s of all) {
    const name = s.scope === 'registry' ? chalk.dim(s.name) : chalk.white(s.name);
    const ver  = s.version || s.registryVersion || chalk.dim('–');
    const inv  = s.invocation || `/${s.name}`;
    err(col(name, 26) + col(s.scope, 10) + col(inv, 28) + col(ver, 8) + statusStr(s.gitStatus, s.registrySync));
  }

  if (rc.registries.length > 0) {
    err(chalk.bold('\nREGISTRIES'));
    err(chalk.dim('─'.repeat(60)));
    for (const reg of rc.registries) {
      const tag = reg.primary ? chalk.green(' (primary)') : '';
      err(`  ${chalk.white(reg.name)}${tag}  ${chalk.dim(reg.url)}`);
    }
    if (rc.linked?.length) {
      for (const url of rc.linked) err(chalk.dim(`    └─ linked: ${url}`));
    }
  }

  err('');
}

module.exports = { listCommand };
