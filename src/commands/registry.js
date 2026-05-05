'use strict';
const chalk = require('chalk');
const { load: loadRC, save: saveRC } = require('../core/rc');
const { fetchRegistry } = require('../core/registry-client');

async function registryListCommand() {
  const rc = loadRC();
  console.error(chalk.bold('\nREGISTRIES'));
  console.error(chalk.dim('─'.repeat(60)));

  for (const reg of rc.registries) {
    const tag = reg.primary ? chalk.green(' (primary)') : '';
    let count = '';
    try {
      const manifest = await fetchRegistry(reg);
      count = chalk.dim(` — ${manifest.skills?.length || 0} skills`);
    } catch { count = chalk.red(' — unavailable'); }
    console.error(`  ${chalk.white(reg.name)}${tag}${count}`);
    console.error(`  ${chalk.dim(reg.url)}\n`);
  }

  if (rc.linked?.length) {
    console.error(chalk.dim('  Linked (base):'));
    for (const url of rc.linked) console.error(chalk.dim(`    └─ ${url}`));
    console.error('');
  }
}

async function registryAddCommand(url, options) {
  const rc = loadRC();
  const name = options.name || url.split('/').filter(Boolean).pop().replace(/\.git$/, '');

  if (rc.registries.find(r => r.name === name || r.url === url)) {
    console.error(chalk.yellow(`Registry '${name}' already configured`));
    return;
  }

  rc.registries.push({ name, url, primary: rc.registries.length === 0 });
  saveRC(rc, options.project ? 'project' : 'global');
  console.error(chalk.green(`✓ Added registry: ${name} → ${url}`));
}

async function registryRemoveCommand(name, options) {
  const rc = loadRC();
  const idx = rc.registries.findIndex(r => r.name === name);
  if (idx === -1) {
    console.error(chalk.red(`✗ Registry '${name}' not found`));
    process.exit(1);
  }
  rc.registries.splice(idx, 1);
  saveRC(rc, options.project ? 'project' : 'global');
  console.error(chalk.green(`✓ Removed: ${name}`));
}

module.exports = { registryListCommand, registryAddCommand, registryRemoveCommand };
