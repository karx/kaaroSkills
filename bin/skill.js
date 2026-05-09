#!/usr/bin/env node
'use strict';

const { program } = require('commander');
const { version } = require('../package.json');

const { listCommand }     = require('../src/commands/list');
const { contextCommand }  = require('../src/commands/context');
const { serveCommand }    = require('../src/commands/serve');
const { installCommand }  = require('../src/commands/install');
const { editCommand }     = require('../src/commands/edit');
const { initCommand }     = require('../src/commands/init');
const { statusCommand }   = require('../src/commands/status');
const { syncCommand }     = require('../src/commands/sync');
const { publishCommand }  = require('../src/commands/publish');
const { registryListCommand, registryAddCommand, registryRemoveCommand } = require('../src/commands/registry');
const { evalCommand }   = require('../src/commands/eval');
const { scoreCommand }  = require('../src/commands/score');

program
  .name('skill')
  .version(version)
  .description('Skill package manager for Claude Code and agent tooling');

program
  .command('list')
  .description('List all discovered and registry skills')
  .option('--json',     'Output as JSON (agent-friendly)')
  .option('--global',   'Show only global (~/.claude/skills) skills')
  .option('--project',  'Show only project (.claude/skills) skills')
  .option('--all',      'Include uninstalled skills from registry')
  .option('--registry', 'Annotate with registry versions')
  .action(listCommand);

program
  .command('context <name>')
  .description('Print SKILL.md to stdout — pipe into agent context')
  .action(contextCommand);

program
  .command('install <name>')
  .description('Install a skill from the registry')
  .option('--global', 'Install to ~/.claude/skills/ (default: project)')
  .action(installCommand);

program
  .command('init <name>')
  .description('Scaffold a new skill with frontmatter template')
  .option('--global', 'Create in global skills directory')
  .action(initCommand);

program
  .command('edit <name>')
  .description('Open SKILL.md in $EDITOR and commit on save')
  .option('--no-commit', 'Skip git commit after editing')
  .action(editCommand);

program
  .command('status')
  .description('Show git sync state for all discovered skills')
  .action(statusCommand);

program
  .command('sync [name]')
  .description('Pull latest SKILL.md from registry (all skills or one by name)')
  .action(syncCommand);

program
  .command('publish <path>')
  .description('Generate registry.json entry for a local skill')
  .action(publishCommand);

program
  .command('serve')
  .description('Start read-only web dashboard')
  .option('-p, --port <port>', 'Port to listen on', '3000')
  .option('--no-open', 'Do not open browser automatically')
  .action(serveCommand);

const reg = program
  .command('registry')
  .description('Manage registries');

reg.command('list')
  .description('List configured registries')
  .action(registryListCommand);

reg.command('add <url>')
  .description('Add a registry by URL')
  .option('--name <name>',  'Override registry name')
  .option('--project',      'Save to project .agents/kaaroRC instead of global')
  .action(registryAddCommand);

reg.command('remove <name>')
  .description('Remove a registry by name')
  .option('--project', 'Remove from project .agents/kaaroRC')
  .action(registryRemoveCommand);

program
  .command('eval')
  .description('Run spec compliance eval — SPEC.md v0.2 vs implementation')
  .option('--json', 'Output results as JSON')
  .action(evalCommand);

program
  .command('score [name]')
  .description('Score skills against spec, registry, and (optionally) session data')
  .option('--detail',           'Show per-issue breakdown under each skill')
  .option('--json',             'Output as JSON')
  .option('--sessions <path>',  'Path to sessions-data.json from kaaroSessions (enables Tool Hygiene + Usage Health)')
  .action(scoreCommand);

program.parse();
