'use strict';
const fs = require('fs');
const https = require('https');
const chalk = require('chalk');
const { discover } = require('../core/discovery');
const { resolveSkill } = require('../core/resolver');
const { load: loadRC } = require('../core/rc');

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

function toRawBase(url) {
  const m = url.match(/^https?:\/\/github\.com\/([^/]+\/[^/]+?)(\.git)?\/?$/);
  if (m) return `https://raw.githubusercontent.com/${m[1]}/main`;
  return url.replace(/\/$/, '');
}

async function syncCommand(name) {
  const rc = loadRC();
  const skills = discover(rc);
  const targets = name ? skills.filter(s => s.name === name) : skills;

  for (const skill of targets) {
    const result = await resolveSkill(skill.name, rc);
    if (!result) {
      console.error(chalk.dim(`  ${skill.name}: not in registry, skipping`));
      continue;
    }
    const { skill: rs, registry } = result;
    const url = `${toRawBase(registry.url)}/${rs.entry}`;
    try {
      const content = await fetchText(url);
      fs.writeFileSync(skill.entryPath, content);
      console.error(chalk.green(`  ✓ synced ${skill.name}`));
    } catch (e) {
      console.error(chalk.red(`  ✗ ${skill.name}: ${e.message}`));
    }
  }
}

module.exports = { syncCommand };
