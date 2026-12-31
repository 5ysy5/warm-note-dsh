import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../../../scripts/diagnose.mjs', import.meta.url));

test('read-only diagnosis distinguishes installed and declared plugins and respects the selected profile', t => {
  const home = mkdtempSync(join(tmpdir(), 'warm-note-test-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const profile = join(home, 'profiles', 'desktop');
  const theme = 'dsh-window-tea-theme';
  const skin = join(profile, 'node_modules', 'cozy');
  mkdirSync(skin, { recursive: true });
  writeFileSync(join(profile, 'package.json'), JSON.stringify({ dependencies: { [theme]: '*', cozy: '*' } }));
  writeFileSync(join(skin, 'package.json'), JSON.stringify({ description: 'Desk skin' }));
  function run() {
    const before = readdirSync(home, { recursive: true });
    const result = spawnSync(process.execPath, [script, '--json', '--profile', 'desktop'], {
      env: { ...process.env, DSH_HOME: home, DSH_PROFILE: 'web', PATH: '' }, encoding: 'utf8',
    });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(readdirSync(home, { recursive: true }), before);
    const report = JSON.parse(result.stdout);
    assert.equal(report.clientMatches, true);
    assert.deepEqual(Object.keys(report.profiles), ['desktop']);
    return report.profiles.desktop;
  }
  const missing = run();
  assert.equal(missing.declared, true);
  assert.equal(missing.installed, null);
  assert.deepEqual(missing.otherThemes, ['cozy']);
  const plugin = join(profile, 'node_modules', theme);
  mkdirSync(plugin);
  writeFileSync(join(plugin, 'package.json'), JSON.stringify({ version: '0.8.2' }));
  const installed = run();
  assert.equal(installed.installed, '0.8.2');
  assert.equal(installed.versionMismatch, true);
  assert.equal(installed.configured, null);
  assert.equal(installed.clientMatches, false);
  writeFileSync(join(plugin, 'package.json'), JSON.stringify({ version: JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).version }));
  writeFileSync(join(plugin, 'client.js'), 'stale cache');
  const stale = run();
  assert.equal(stale.versionMismatch, false);
  assert.equal(stale.clientMatches, false);
  assert.equal(stale.clientSha256.length, 64);
  writeFileSync(join(plugin, 'package.json'), JSON.stringify({ version: '0.8.2' }));
  const manifest = bundles => writeFileSync(join(profile, 'package.json'), JSON.stringify({
    dependencies: { [theme]: '*', cozy: '*' }, dsh: { profile: { bundles } },
  }));
  manifest([theme]);
  const soleTheme = run();
  assert.equal(soleTheme.configured, true);
  assert.deepEqual(soleTheme.otherThemes, []);
  assert.deepEqual(soleTheme.unconfiguredThemes, ['cozy']);
  manifest(['cozy']);
  const disabled = run();
  assert.equal(disabled.configured, false);
  assert.deepEqual(disabled.otherThemes, ['cozy']);
});
