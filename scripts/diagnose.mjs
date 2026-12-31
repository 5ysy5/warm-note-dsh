import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { createHash } from 'node:crypto';
import { buildClient } from '../assets/window-tea-theme/build.mjs';
import { browserChannel } from '../assets/window-tea-theme/tests/browser.mjs';

const { values } = parseArgs({ options: {
  profile: { type: 'string' }, harness: { type: 'string' }, json: { type: 'boolean' },
}});
const profile = values.profile || process.env.DSH_PROFILE;
if (profile && !/^[\w-]+$/.test(profile)) throw Error('无效的 profile 名称');
const home = process.env.DSH_HOME || join(homedir(), '.dsh');
const theme = new URL('../assets/window-tea-theme/', import.meta.url);
const read = path => readFileSync(path, 'utf8');
const json = path => JSON.parse(read(path));
const pkg = json(new URL('package.json', theme));
const report = { theme: pkg.version, node: process.version, profile: profile || null, profiles: {}, errors: [] };
const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex');

// Only extract version metadata from an explicitly selected Windows executable.
if (values.harness && process.platform === 'win32') {
  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    '[Diagnostics.FileVersionInfo]::GetVersionInfo($env:WARM_NOTE_EXE).FileVersion'],
    { env: { ...process.env, WARM_NOTE_EXE: values.harness }, encoding: 'utf8', timeout: 20000, windowsHide: true });
  report.harness = result.stdout?.trim() || null;
  if (!report.harness) {
    report.versionHint = result.error?.code === 'ETIMEDOUT' ? '读取文件版本超时' :
      result.error ? '无法启动版本检查 ' + result.error.code : '无法读取文件版本，请检查 --harness 路径和文件权限';
  }
} else {
  const result = spawnSync('dsh', ['--version'], { encoding: 'utf8', timeout: 5000 });
  report.harness = result.stdout?.match(/\d+\.\d+\.\d+[\w.-]*/)?.[0] || null;
}

for (const key of profile ? [profile] : ['desktop', 'web']) {
  const dir = join(home, 'profiles', key);
  const manifest = join(dir, 'package.json');
  const entry = report.profiles[key] = { initialized: existsSync(manifest), installed: null, otherThemes: [] };
  if (!entry.initialized) continue;
  try {
    const manifestData = json(manifest);
    const deps = manifestData.dependencies || {};
    // Only infer configured bundles from the explicit string-list format.
    const bundles = manifestData.dsh?.profile?.bundles;
    const configured = Array.isArray(bundles) && bundles.every(name => typeof name === 'string')
      ? new Set(bundles) : null;
    entry.configured = configured?.has(pkg.name) ?? null;
    entry.unconfiguredThemes = [];
    entry.declared = Object.hasOwn(deps, pkg.name);
    for (const name of new Set([...Object.keys(deps), pkg.name])) {
      if (!/^(?:@[\w.-]+\/)?[\w-][\w.-]*$/.test(name)) continue;
      const file = join(dir, 'node_modules', name, 'package.json');
      if (!existsSync(file)) continue;
      const data = json(file);
      if (name === pkg.name) {
        entry.installed = data.version;
        entry.versionMismatch = data.version !== pkg.version;
        const client = join(dir, 'node_modules', name, 'client.js');
        entry.clientSha256 = existsSync(client) ? digest(client) : null;
        entry.clientMatches = entry.clientSha256 !== null && existsSync(new URL('client.js', theme)) &&
          entry.clientSha256 === digest(new URL('client.js', theme));
      } else if (/theme|skin|皮肤|主题/i.test([name, data.description, data.keywords].join(' '))) {
        if (configured && !configured.has(name)) entry.unconfiguredThemes.push(name);
        else entry.otherThemes.push(name);
      }
    }
  } catch (error) { report.errors.push(key + ' 配置读取异常 ' + error.name); }
}

try {
  const expected = buildClient();
  report.clientMatches = expected === read(new URL('client.js', theme));
  if (!report.clientMatches) report.errors.push('client.js 与源码不一致，请重新构建');
} catch (error) {
  report.errors.push('构建输入或产物异常 ' + (error.path?.split(/[\\/]/).pop() || error.name));
}
report.browser = { playwright: false, chromium: false, channel: process.env.WARM_NOTE_BROWSER_CHANNEL || null };
try {
  const require = createRequire(new URL('package.json', theme));
  const { chromium } = require('playwright');
  report.browser.playwright = require('playwright/package.json').version;
  report.browser.chromium = existsSync(chromium.executablePath());
  report.browser.channel = browserChannel(chromium) || null;
} catch { /* Optional for installation and preview. */ }

if (values.json) console.log(JSON.stringify(report, null, 2));
else {
  console.log('温笺', report.theme, '· Node', report.node, '· Harness', report.harness || report.versionHint || '未知，可指定 --harness 完整路径');
  console.log('检查目标', profile || 'desktop 和 web（未指定当前 profile）');
  for (const [name, info] of Object.entries(report.profiles)) {
    const status = !info.initialized ? '无配置' : info.installed ? '已安装 ' + info.installed :
      info.declared ? '已声明但缺少安装文件' : '未检测到安装';
    const config = info.configured === true ? '已列入加载清单' : info.configured === false ? '未列入加载清单' : '';
    console.log(name, status, info.versionMismatch ? '（与源码版本不同）' : '', config);
    if (info.installed) console.log('安装脚本 SHA-256', info.clientSha256 || '缺失', info.clientMatches ? '一致' : '与当前包不同');
    if (info.otherThemes.length) console.log('可能重叠的皮肤', info.otherThemes.join(', '));
    if (info.unconfiguredThemes?.length) console.log('已安装但未列入加载清单的皮肤', info.unconfiguredThemes.join(', '));
  }
  console.log('安装状态来自本地清单，实际启用状态请以插件管理器为准。');
  console.log('构建与素材', report.clientMatches ? '一致' : '异常');
  console.log('Playwright', report.browser.playwright || '未安装', '· Chromium 文件',
    report.browser.chromium ? '存在' : '未找到', '· 测试通道', report.browser.channel || '默认');
  for (const error of report.errors) console.error(error);
}
if (report.errors.length) process.exitCode = 1;
