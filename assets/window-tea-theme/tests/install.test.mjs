import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

test('desktop package lifecycle, hash validation and failed upgrade recovery', {
  skip: process.platform !== 'win32'
}, t => {
  const home = mkdtempSync(join(tmpdir(), '温笺 tea profile '));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const profile = join(home, 'profiles/desktop');
  const bin = join(home, 'resources/runtime/cli/bin');
  const exe = join(home, 'DeepSeek Harness.exe');
  mkdirSync(profile, { recursive: true });
  mkdirSync(bin, { recursive: true });
  writeFileSync(exe, '');
  writeFileSync(join(profile, 'package.json'), '{}');
  writeFileSync(join(bin, 'dsh.cmd'), '@echo off\r\nnode "%~dp0mock.cjs" %*\r\n');
  writeFileSync(join(bin, 'mock.cjs'), `
    const fs = require('node:fs'), path = require('node:path');
    const profile = path.join(process.env.DSH_HOME, 'profiles/desktop');
    const dir = path.join(profile, 'node_modules/dsh-window-tea-theme');
    const meta = path.join(profile, 'package.json');
    if (process.argv[5] === 'remove') {
      fs.rmSync(dir, {recursive:true});
      fs.writeFileSync(meta, '{}');
    } else {
      fs.mkdirSync(dir, { recursive: true });
      require('node:child_process').execFileSync('tar.exe', ['-xf', '-', '--strip-components=1'], {
        cwd: dir, input: fs.readFileSync(process.argv[6])
      });
      fs.writeFileSync(meta, JSON.stringify({dependencies:{'dsh-window-tea-theme':'file:mock'}}));
      const fault = path.join(profile, 'fail-once');
      if(fs.existsSync(fault)){fs.unlinkSync(fault); fs.writeFileSync(path.join(dir,'client.js'),'bad');}
    }
  `);
  const script = fileURLToPath(new URL('../../../scripts/windows.ps1', import.meta.url));
  const run = (...args) => spawnSync('pwsh.exe', ['-NoProfile', '-File', script, ...args, '-Harness', exe],
    { env: { ...process.env, DSH_HOME: home }, timeout: 60000, encoding: 'utf8', windowsHide: true });
  const ok = (...args) => {
    const r = run(...args);
    assert.equal(r.status, 0, r.stdout + r.stderr);
  };
  ok('install');
  ok('verify');
  const backups = join(home, 'backups/warm-note');
  const before = readdirSync(backups);
  ok('update');
  assert.deepEqual(readdirSync(backups), before, 'identical update must not create a new backup');
  assert.notEqual(run('rollback','-BackupId','..').status, 0);
  const client = join(profile, 'node_modules/dsh-window-tea-theme/client.js');
  writeFileSync(client, 'old');
  assert.notEqual(run('verify').status, 0);
  writeFileSync(join(profile,'fail-once'), '');
  const failed = run('update');
  assert.match(failed.stderr, /Installed package mismatch/);
  assert.equal(readFileSync(client, 'utf8'), 'old');
  const id = readdirSync(backups).sort().at(-1);
  ok('update');
  const backup = join(backups, id, 'package');
  writeFileSync(join(backup, 'client.js'), 'broken');
  assert.match(run('rollback', '-BackupId', id).stderr, /Backup mismatch/);
  ok('verify');
  writeFileSync(join(backup, 'client.js'), 'old');
  writeFileSync(join(backup, 'unrelated.txt'), 'ignore');
  ok('rollback', '-BackupId', id);
  assert.equal(existsSync(join(profile, 'node_modules/dsh-window-tea-theme/unrelated.txt')), false);
  assert.equal(readFileSync(client, 'utf8'), 'old');
  ok('uninstall');
  assert.equal(existsSync(client), false);
});
