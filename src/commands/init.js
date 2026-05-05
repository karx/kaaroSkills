'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const chalk = require('chalk');
const { load: loadRC } = require('../core/rc');

const TEMPLATE = (name) => `---
name: ${name}
description: One-line description — used by Claude to decide when this skill is relevant
allowed-tools: Read, Write, Bash
argument-hint: "[optional argument]"
version: 0.1.0
---

# ${name}

## Overview

Describe what this skill does and when it should be invoked.

## Steps

1. Step one
2. Step two
3. Step three

## Constraints

- Constraint or quality gate
- Another constraint

## Output Format

Describe the expected output.
`;

async function initCommand(name, options) {
  const rc = loadRC();
  let targetDir;

  if (options.global) {
    const gp = rc.skillPaths.global.startsWith('~')
      ? path.join(os.homedir(), rc.skillPaths.global.slice(1))
      : path.resolve(rc.skillPaths.global);
    targetDir = path.join(gp, name);
  } else {
    targetDir = path.join(process.cwd(), rc.skillPaths.project || '.claude/skills', name);
  }

  if (fs.existsSync(targetDir)) {
    console.error(chalk.red(`✗ Skill '${name}' already exists at ${targetDir}`));
    process.exit(1);
  }

  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(path.join(targetDir, 'SKILL.md'), TEMPLATE(name));

  console.error(chalk.green(`\n✓ Created: ${name}`));
  console.error(chalk.dim(`  Path:    ${targetDir}`));
  console.error(chalk.dim(`  Invoke:  /${name}`));
  console.error(`\n  Next: ${chalk.cyan(`skill edit ${name}`)}\n`);
}

module.exports = { initCommand };
