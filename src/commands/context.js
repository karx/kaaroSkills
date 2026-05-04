'use strict';
const fs = require('fs');
const { discover } = require('../core/discovery');
const { resolveSkill } = require('../core/resolver');
const { load: loadRC } = require('../core/rc');

async function contextCommand(name) {
  const rc = loadRC();
  const skills = discover(rc);
  const local = skills.find(s => s.name === name);

  if (local) {
    process.stdout.write(fs.readFileSync(local.entryPath, 'utf8'));
    return;
  }

  // Fall back to registry metadata
  const result = await resolveSkill(name, rc);
  if (!result) {
    process.stderr.write(`skill: '${name}' not found locally or in any registry\n`);
    process.exit(1);
  }

  const { skill: s } = result;
  const lines = [
    `# Skill: ${s.name}`,
    `**Description:** ${s.description}`,
    `**Invocation:** \`${s.invocation || '/' + s.name}\``,
    s.tools?.length ? `**Tools:** ${s.tools.join(', ')}` : '',
    s.argumentHint ? `**Usage:** \`${s.invocation} ${s.argumentHint}\`` : '',
    '',
    `_Install to access full prompt:_ \`skill install ${s.name}\``,
  ].filter(l => l !== null);

  process.stdout.write(lines.join('\n') + '\n');
}

module.exports = { contextCommand };
