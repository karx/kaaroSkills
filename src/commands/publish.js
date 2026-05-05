'use strict';
const fs = require('fs');
const path = require('path');
const chalk = require('chalk');
const { parseFrontmatter } = require('../core/discovery');
const { load: loadRC } = require('../core/rc');

async function publishCommand(skillPath) {
  const rc = loadRC();
  const skillMdPath = skillPath.endsWith('SKILL.md') ? skillPath : path.join(skillPath, 'SKILL.md');

  if (!fs.existsSync(skillMdPath)) {
    console.error(chalk.red(`✗ No SKILL.md found at ${skillMdPath}`));
    process.exit(1);
  }

  const content = fs.readFileSync(skillMdPath, 'utf8');
  const fm = parseFrontmatter(content);
  const skillDir = path.dirname(skillMdPath);
  const skillName = fm.name || path.basename(skillDir);

  const primary = rc.registries.find(r => r.primary) || rc.registries[0];
  if (!primary) {
    console.error(chalk.red('✗ No registry configured. Run: skill registry add <url>'));
    process.exit(1);
  }

  const tools = fm['allowed-tools']
    ? (Array.isArray(fm['allowed-tools']) ? fm['allowed-tools'] : fm['allowed-tools'].split(',').map(s => s.trim()))
    : [];

  const entry = {
    name: skillName,
    version: fm.version || '0.1.0',
    description: fm.description || '',
    invocation: `/${skillName}`,
    argumentHint: fm['argument-hint'] || '',
    entry: `skills/${skillName}/SKILL.md`,
    tools,
    tags: [],
    dependencies: [],
    platforms: ['claude-code'],
  };

  console.error(chalk.bold(`\nPublishing ${chalk.white(skillName)} to ${chalk.white(primary.name)}`));
  console.error(chalk.dim(`Registry: ${primary.url}\n`));
  console.error(chalk.dim('Steps:'));
  console.error(`  1. Copy ${chalk.cyan(skillDir)} → registry repo's ${chalk.cyan('skills/' + skillName + '/')}`);
  console.error(`  2. Add entry below to ${chalk.cyan('registry.json → skills[]')}`);
  console.error(`  3. Commit and push\n`);
  console.error(chalk.bold('registry.json entry:'));
  process.stdout.write(Buffer.from(JSON.stringify(entry, null, 2) + '\n', 'utf8'));
  console.error('');
}

module.exports = { publishCommand };
