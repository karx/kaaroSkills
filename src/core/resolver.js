'use strict';
const { fetchRegistry } = require('./registry-client');

async function resolveSkill(nameOrScoped, rc) {
  let registryName = null;
  let skillName = nameOrScoped;

  const m = nameOrScoped.match(/^@([^/]+)\/(.+)$/);
  if (m) { registryName = m[1]; skillName = m[2]; }

  const registries = registryName
    ? rc.registries.filter(r => r.name === registryName)
    : rc.registries;

  const all = [
    ...registries,
    ...(rc.linked || []).map(url => ({ name: url, url })),
  ];

  for (const registry of all) {
    try {
      const manifest = await fetchRegistry(registry);
      const found = (manifest.skills || []).find(s => s.name === skillName);
      if (found) return { skill: found, registry, manifest };
    } catch { /* try next */ }
  }
  return null;
}

async function resolveDependencies(skill, rc, resolved = new Set()) {
  if (resolved.has(skill.name)) return [];
  resolved.add(skill.name);
  const deps = [];
  for (const dep of skill.dependencies || []) {
    const result = await resolveSkill(dep, rc);
    if (result) {
      deps.push(result);
      deps.push(...await resolveDependencies(result.skill, rc, resolved));
    }
  }
  return deps;
}

module.exports = { resolveSkill, resolveDependencies };
