'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const chalk = require('chalk');
const { discover } = require('../core/discovery');
const { isTracked, getFileStatus } = require('../core/git');
const { fetchRegistry } = require('../core/registry-client');
const { load: loadRC } = require('../core/rc');

function openBrowser(url) {
  const cmd = process.platform === 'darwin' ? `open "${url}"`
    : process.platform === 'win32' ? `start "" "${url}"`
    : `xdg-open "${url}"`;
  exec(cmd);
}

async function buildPayload() {
  const rc = loadRC();
  const skills = discover(rc);

  for (const s of skills) {
    s.gitTracked = isTracked(s.entryPath);
    s.gitStatus  = s.gitTracked ? getFileStatus(s.entryPath) : 'untracked';
    try { s.content = fs.readFileSync(s.entryPath, 'utf8'); } catch {}
  }

  const registries = [];
  for (const reg of rc.registries) {
    try {
      const manifest = await fetchRegistry(reg);
      registries.push({ ...reg, manifest });
    } catch {
      registries.push({ ...reg, error: 'unavailable' });
    }
  }

  return { skills, registries, rc };
}

async function serveCommand(options) {
  const port = parseInt(options.port, 10) || 3000;
  const webDir = path.join(__dirname, '../../web');

  const server = http.createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (req.url === '/api/skills') {
      res.setHeader('Content-Type', 'application/json');
      const payload = await buildPayload();
      res.end(JSON.stringify(payload));
      return;
    }

    const indexPath = path.join(webDir, 'index.html');
    if (fs.existsSync(indexPath)) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(fs.readFileSync(indexPath));
    } else {
      res.statusCode = 404;
      res.end('web/index.html not found — run from kaaroSkills root');
    }
  });

  server.listen(port, () => {
    const url = `http://localhost:${port}`;
    console.log(chalk.bold('\nSkill Registry'));
    console.log(chalk.dim('─'.repeat(40)));
    console.log(`  ${chalk.green('●')} ${chalk.cyan(url)}`);
    console.log(`  ${chalk.dim('API')} ${url}/api/skills`);
    console.log(chalk.dim('\n  Ctrl+C to stop\n'));
    if (options.open !== false) openBrowser(url);
  });
}

module.exports = { serveCommand };
