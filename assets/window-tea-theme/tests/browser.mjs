import { existsSync } from 'node:fs';
import { join } from 'node:path';

// Respect the configured channel, then prefer the Playwright-managed installation.
export function browserChannel(chromium) {
  if (process.env.WARM_NOTE_BROWSER_CHANNEL) return process.env.WARM_NOTE_BROWSER_CHANNEL;
  if (existsSync(chromium.executablePath()) || process.platform !== 'win32') return undefined;
  const roots = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean);
  for (const [channel, file] of [['chrome', 'Google/Chrome/Application/chrome.exe'], ['msedge', 'Microsoft/Edge/Application/msedge.exe']]) {
    if (roots.some(root => existsSync(join(root, file)))) return channel;
  }
}
