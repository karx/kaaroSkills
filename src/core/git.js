'use strict';
const fs = require('fs');
const { execSync } = require('child_process');
const path = require('path');

function run(cmd, cwd) {
  try {
    return execSync(cmd, { cwd, stdio: ['pipe', 'pipe', 'pipe'] }).toString().trim();
  } catch {
    return null;
  }
}

function getGitRoot(filePath) {
  const dir = fs.existsSync(filePath) && fs.statSync(filePath).isDirectory() ? filePath : path.dirname(filePath);
  return run('git rev-parse --show-toplevel', dir);
}

function isTracked(filePath) {
  return getGitRoot(filePath) !== null;
}

function getFileStatus(filePath) {
  const dir = path.dirname(filePath);
  const status = run(`git status --porcelain "${filePath}"`, dir);
  if (status === null) return 'untracked';
  return status === '' ? 'clean' : 'modified';
}

function getLastCommit(filePath) {
  const dir = path.dirname(filePath);
  return run(`git log -1 --format="%h %s" -- "${filePath}"`, dir);
}

function commitFile(filePath, message) {
  const dir = path.dirname(filePath);
  execSync(`git add "${filePath}"`, { cwd: dir, stdio: 'inherit' });
  execSync(`git commit -m "${message}"`, { cwd: dir, stdio: 'inherit' });
}

module.exports = { getGitRoot, isTracked, getFileStatus, getLastCommit, commitFile };
