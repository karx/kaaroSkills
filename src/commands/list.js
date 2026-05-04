'use strict';
const chalk = require('chalk');
const { discover } = require('../core/discovery');
const { isTracked, getFileStatus } = require('../core/git');
const { fetchRegistry } = require('../core/registry-client');
const { load: loadRC } = require('../core/rc');

function col(s, n) { return String(s).padEnd(n).slice(0, n); }

function statusStr(s) {
  if (s === 'clean')   return chalk.green('✓ synced');
  if (s === 'modified') return chalk.yellow('~ modified');
  if (s === 'untracked') return chalk.dim('? untracked');
  if (s === 'not-installed') return chalk.dim('– not installed');
  return chalk.dim(s || '');
}

async function listCommand(options) {
  const rc = loadRC();
  let skills = discover(rc);

  if (options.global)  skills = skills.filter(s => s.scope === 'global');
  if (options.project) skills = skills.filter(s => s.scope === 'project');

  // Enrich with git status
  for (const s of skills) {
    s.gitTracked = isTracked(s.entryPath);
    s.gitStatus  = s.gitTracked ? getFileStatus(s.entryPath) : 'untracked';
  }

  // Fetch registry to annotate versions and find uninstalled skills
  const registrySkills = [];
  if (options.all || options.registry) {
    for (const reg of rc.registries) {
      try {
        const manifest = await fetchRegistry(reg);
        for (const rs of manifest.skills || []) {
          const local = skills.find(l => l.name === rs.name);
          if (local) {
            local.registryVersion = rs.version;
            local.registryName = reg.name;
          } else {
            registrySkills.push({ ...rs, scope: 'registry', registryName: reg.name, gitStatus: 'not-installed' });
          }
        }
      } catch { /* offline or unavailable */ }
    }
  }

  const all = [...skills, ...registrySkills];

  if (options.json) {
    console.log(JSON.stringify(all, null, 2));
    return;
  }

  console.log(chalk.bold('\nSKILLS'));
  console.log(chalk.dim('─'.repeat(88)));
  console.log(chalk.dim(col('NAME', 26) + col('SCOPE', 10) + col('INVOCATION', 28) + col('VER', 8) + 'STATUS'));
  console.log(chalk.dim('─'.repeat(88)));

  for (const s of all) {
    const name = s.scope === 'registry' ? chalk.dim(s.name) : chalk.white(s.name);
    const ver  = s.version || s.registryVersion || chalk.dim('–');
    const inv  = s.invocation || `/${s.name}`;
    console.log(col(name, 26) + col(s.scope, 10) + col(inv, 28) + col(ver, 8) + statusStr(s.gitStatus));
  }

  if (rc.registries.length > 0) {
    console.log(chalk.bold('\nREGISTRIES'));
    console.log(chalk.dim('─'.repeat(60)));
    for (const reg of rc.registries) {
      const tag = reg.primary ? chalk.green(' (primary)') : '';
      console.log(`  ${chalk.white(reg.name)}${tag}  ${chalk.dim(reg.url)}`);
    }
    if (rc.linked?.length) {
      for (const url of rc.linked) console.log(chalk.dim(`    └─ linked: ${url}`));
    }
  }

  console.log('');
}

module.exports = { listCommand };
