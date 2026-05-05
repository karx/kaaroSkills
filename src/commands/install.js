'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');
const chalk = require('chalk');
const { resolveSkill, resolveDependencies } = require('../core/resolver');
const { load: loadRC } = require('../core/rc');

function resolvePath(p) {
  if (p.startsWith('~')) return path.join(os.homedir(), p.slice(1));
  return path.resolve(p);
}

function fetchText(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'kaaro-skills/1' } }, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        return fetchText(res.headers.location).then(resolve).catch(reject);
      }
      let data = '';
      res.on('data', c => (data += c));
      res.on('end', () => res.statusCode === 200 ? resolve(data) : reject(new Error(`HTTP ${res.statusCode}`)));
    }).on('error', reject);
  });
}

function toRawBase(registryUrl) {
  const m = registryUrl.match(/^https?:\/\/github\.com\/([^/]+\/[^/]+?)(\.git)?\/?$/);
  if (m) return `https://raw.githubusercontent.com/${m[1]}/main`;
  return registryUrl.replace(/\/$/, '');
}

async function installOne(skill, registry, rc, scope) {
  const base = toRawBase(registry.url);
  const targetDir = scope === 'global'
    ? path.join(resolvePath(rc.skillPaths.global), skill.name)
    : path.join(process.cwd(), rc.skillPaths.project || '.claude/skills', skill.name);

  fs.mkdirSync(targetDir, { recursive: true });
  const content = await fetchText(`${base}/${skill.entry}`);
  fs.writeFileSync(path.join(targetDir, 'SKILL.md'), content);
  console.error(chalk.green(`  ✓ ${skill.name} → ${targetDir}`));
}

async function installCommand(name, options) {
  const rc = loadRC();
  console.error(`\nResolving ${chalk.white(name)}...`);

  const result = await resolveSkill(name, rc);
  if (!result) {
    console.error(chalk.red(`  ✗ '${name}' not found in any registry`));
    process.exit(1);
  }

  const { skill, registry } = result;
  const deps = await resolveDependencies(skill, rc);
  const plan = [...deps, { skill, registry }];

  console.error(`\nWill install:`);
  for (const item of plan) {
    const s = item.skill;
    const label = item === plan[plan.length - 1] ? '   ' : chalk.dim('dep');
    console.error(`  ${label} ${s.name}@${s.version || 'latest'}`);
  }
  console.error('');

  const scope = options.global ? 'global' : 'project';
  for (const item of plan) await installOne(item.skill, item.registry, rc, scope);

  console.error(chalk.bold(`\n✓ Invoke with: ${chalk.cyan(skill.invocation || '/' + skill.name)}`));
  if (skill.argumentHint) console.error(chalk.dim(`  Usage: ${skill.invocation} ${skill.argumentHint}`));
  console.error('');
}

module.exports = { installCommand };
