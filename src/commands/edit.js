'use strict';
const { spawnSync } = require('child_process');
const chalk = require('chalk');
const { discover } = require('../core/discovery');
const { isTracked, getFileStatus, commitFile } = require('../core/git');
const { load: loadRC } = require('../core/rc');

async function editCommand(name, options) {
  const rc = loadRC();
  const skills = discover(rc);
  const skill = skills.find(s => s.name === name);

  if (!skill) {
    console.error(chalk.red(`✗ Skill '${name}' not found locally`));
    process.exit(1);
  }

  const editor = process.env.EDITOR || process.env.VISUAL
    || (process.platform === 'win32' ? 'notepad' : 'vi');

  console.error(chalk.dim(`Opening in ${editor}...`));
  spawnSync(editor, [skill.entryPath], { stdio: 'inherit', shell: true });

  if (options.noCommit) return;

  if (!isTracked(skill.entryPath)) {
    console.error(chalk.yellow(`\n  Note: ${name} is not in a git repo — changes saved, not committed`));
    return;
  }

  if (getFileStatus(skill.entryPath) !== 'modified') {
    console.error(chalk.dim('\n  No changes detected.'));
    return;
  }

  try {
    commitFile(skill.entryPath, `skill(${name}): update SKILL.md`);
    console.error(chalk.green(`\n  ✓ Committed`));
  } catch (e) {
    console.error(chalk.red(`\n  ✗ Commit failed — stage and commit manually`));
    console.error(chalk.dim(`    ${e.message}`));
  }
}

module.exports = { editCommand };
