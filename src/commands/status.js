'use strict';
const path = require('path');
const chalk = require('chalk');
const { discover } = require('../core/discovery');
const { isTracked, getFileStatus, getLastCommit, getGitRoot } = require('../core/git');
const { load: loadRC } = require('../core/rc');

const icon = { clean: chalk.green('✓'), modified: chalk.yellow('~'), untracked: chalk.dim('?') };

async function statusCommand() {
  const rc = loadRC();
  const skills = discover(rc);

  console.error(chalk.bold('\nSKILL STATUS'));
  console.error(chalk.dim('─'.repeat(70)));

  for (const s of skills) {
    const tracked   = isTracked(s.entryPath);
    const gitStatus = tracked ? getFileStatus(s.entryPath) : 'untracked';
    const last      = tracked ? getLastCommit(s.entryPath) : null;
    const root      = tracked ? getGitRoot(path.dirname(s.entryPath)) : null;

    console.error(`\n${icon[gitStatus] || chalk.dim('-')} ${chalk.white(s.name)} ${chalk.dim(`[${s.scope}]`)}`);
    console.error(`  ${chalk.dim('invoke:')}  ${s.invocation}`);
    console.error(`  ${chalk.dim('path:')}    ${s.path}`);
    console.error(`  ${chalk.dim('git:')}     ${tracked ? chalk.dim(root) : chalk.gray('not tracked')}`);
    if (last) console.error(`  ${chalk.dim('last:')}    ${chalk.dim(last)}`);
    if (gitStatus === 'modified') console.error(`  ${chalk.yellow('→ uncommitted changes')}`);
  }
  console.error('');
}

module.exports = { statusCommand };
