'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');

const CACHE_DIR = path.join(os.homedir(), '.agents', 'cache');
const CACHE_TTL = 24 * 60 * 60 * 1000;

function toRawUrl(url) {
  const m = url.match(/^https?:\/\/github\.com\/([^/]+\/[^/]+?)(\.git)?\/?$/);
  if (m) return `https://raw.githubusercontent.com/${m[1]}/main/registry.json`;
  if (!url.endsWith('.json')) return url.replace(/\/$/, '') + '/registry.json';
  return url;
}

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'kaaro-skills/1' } }, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        return fetchUrl(res.headers.location).then(resolve).catch(reject);
      }
      let data = '';
      res.on('data', c => (data += c));
      res.on('end', () => {
        if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`));
        try { resolve(JSON.parse(data)); } catch { reject(new Error('Invalid JSON')); }
      });
    }).on('error', reject);
  });
}

function cachePath(name) {
  return path.join(CACHE_DIR, `${name.replace(/[^a-z0-9]/gi, '_')}.json`);
}

function readCache(name) {
  const cp = cachePath(name);
  if (!fs.existsSync(cp)) return null;
  try {
    const { timestamp, data } = JSON.parse(fs.readFileSync(cp, 'utf8'));
    return Date.now() - timestamp < CACHE_TTL ? data : null;
  } catch { return null; }
}

function writeCache(name, data) {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  fs.writeFileSync(cachePath(name), JSON.stringify({ timestamp: Date.now(), data }));
}

async function fetchRegistry(registry, { force = false } = {}) {
  if (!force) {
    const cached = readCache(registry.name);
    if (cached) return cached;
  }
  const data = await fetchUrl(toRawUrl(registry.url));
  writeCache(registry.name, data);
  return data;
}

module.exports = { fetchRegistry, toRawUrl };
