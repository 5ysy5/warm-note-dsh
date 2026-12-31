"""Build a local Skill archive from a reviewed file list. No network or Git required."""
from pathlib import Path
from hashlib import sha256
import json
import re
import subprocess
import tarfile
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets'
THEME = ASSETS / 'window-tea-theme'
BUNDLE = 'package.json index.js client.js cordis.patch.yml ASSET-NOTICE.md LICENSE'.split()
FILES = """
.github/workflows/check-theme.yml .gitignore CHANGELOG.md LICENSE README.md SKILL.md
docs/preview.html docs/preview.webp docs/preview-cream.webp docs/preview-motion.gif
references/usage.md references/visual.md scripts/diagnose.mjs scripts/windows.ps1 scripts/release.py
""".split()
CODE = """
.gitattributes build.mjs package-lock.json scene.js tea.css tests/browser.mjs
tests/diagnose.test.mjs tests/install.test.mjs tests/layout.test.mjs
tests/scene.browser.test.mjs tests/windows.test.mjs
""".split()
ART = 'daisies floral-rim letter paper-grain petal-one petal-three petal-two table tulips window'.split()


def check(condition, message):
    if not condition:
        raise SystemExit(message)


def read_json(path):
    return json.loads(path.read_text('utf-8'))


def main():
    package = read_json(THEME / 'package.json')
    version = package['version']
    lock = read_json(THEME / 'package-lock.json')
    check(re.fullmatch(r'\d+\.\d+\.\d+', version) and
          version == lock['version'] == lock['packages']['']['version'], 'Check version numbers')
    tgz = ASSETS / f'dsh-window-tea-theme-{version}.tgz'
    archive = ASSETS / f'dsh-window-tea-skill-{version}.zip'
    report = read_json(ASSETS / f'windows-layout-{version}.json')
    rows = report['rows']
    check(report['version'] == version and report['platform'] == 'win32' and len(rows) == 54
          and all(not row['errors'] for row in rows)
          and [row['mode'] for row in rows] == ['hero', 'active', 'inspector'] * 18,
          'Incomplete Windows matrix')
    with tarfile.open(tgz, 'r:gz') as tar:
        check(sorted(tar.getnames()) == sorted('package/' + f for f in BUNDLE), 'Unexpected theme files')
        for item in tar:
            check(item.isfile() and tar.extractfile(item).read() == (THEME / Path(item.name).name).read_bytes(),
                  f'Package mismatch: {item.name}')
    paths = [ROOT / f for f in FILES] + [THEME / f for f in BUNDLE + CODE]
    paths += [THEME / 'artwork' / (f + '.webp') for f in ART]
    with tempfile.TemporaryDirectory(dir=ASSETS) as tmp:
        dest = Path(tmp) / archive.name
        with zipfile.ZipFile(dest, 'w') as z:
            for path in sorted(paths):
                check(path.is_file() and path.resolve() == path, f'Missing or linked file: {path}')
                member = 'dsh-window-tea/' + path.relative_to(ROOT).as_posix()
                z.writestr(zipfile.ZipInfo(member), path.read_bytes(), zipfile.ZIP_DEFLATED)
        with zipfile.ZipFile(dest) as z:
            check(z.testzip() is None and len(set(z.namelist())) == len(paths), 'Invalid ZIP')
            z.extractall(tmp)
        unpacked = Path(tmp) / 'dsh-window-tea'
        for path in paths:
            check((unpacked / path.relative_to(ROOT)).read_bytes() == path.read_bytes(), str(path))
        result = subprocess.run(['node', 'scripts/diagnose.mjs', '--profile', 'desktop', '--json'],
                                cwd=unpacked, stdout=subprocess.PIPE, timeout=40)
        diagnostic = json.loads(result.stdout)
        check(result.returncode == 0 and diagnostic['clientMatches'], 'Unpacked build check failed')
        dest.replace(archive)
    sums = ASSETS / f'SHA256SUMS-{version}.txt'
    sums.write_text(''.join(f'{sha256(p.read_bytes()).hexdigest()}  {p.name}\n'
                            for p in (tgz, archive)), 'ascii')
    print(f'Checked {len(paths)} Skill files, {len(BUNDLE)} theme files and {len(rows)} layouts')
    print(sums.read_text('ascii'))


if __name__ == '__main__':
    main()
