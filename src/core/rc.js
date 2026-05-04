'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');

const GLOBAL_RC = path.join(os.homedir(), '.agents', 'kaaroRC');
const PROJECT_RC = path.join(process.cwd(), '.agents', 'kaaroRC');

const DEFAULT_RC = {
  version: '1',
  registries: [],
  linked: [],
  skillPaths: {
    global: path.join(os.homedir(), '.claude', 'skills'),
    project: '.claude/skills',
  },
};

function load() {
  let config = JSON.parse(JSON.stringify(DEFAULT_RC));
  if (fs.existsSync(GLOBAL_RC)) {
    try { config = merge(config, JSON.parse(fs.readFileSync(GLOBAL_RC, 'utf8'))); } catch {}
  }
  if (fs.existsSync(PROJECT_RC)) {
    try { config = merge(config, JSON.parse(fs.readFileSync(PROJECT_RC, 'utf8'))); } catch {}
  }
  return config;
}

function merge(base, override) {
  const registries = [...(base.registries || []), ...(override.registries || [])]
    .filter((r, i, arr) => arr.findIndex(x => x.name === r.name) === i);
  const linked = [...new Set([...(base.linked || []), ...(override.linked || [])])];
  return { ...base, ...override, registries, linked, skillPaths: { ...base.skillPaths, ...(override.skillPaths || {}) } };
}

function save(config, scope = 'global') {
  const rcPath = scope === 'project' ? PROJECT_RC : GLOBAL_RC;
  fs.mkdirSync(path.dirname(rcPath), { recursive: true });
  fs.writeFileSync(rcPath, JSON.stringify(config, null, 2));
}

module.exports = { load, save, GLOBAL_RC, PROJECT_RC };
