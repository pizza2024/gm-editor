#!/usr/bin/env node
const execa = require('execa');
const { join, resolve } = require('path');
const fs = require('fs');
const http = require('http');

const root = resolve(__dirname, '..', '..');
const rendererDir = resolve(root, 'packages', 'renderer');
const desktopDir = resolve(root, 'apps', 'desktop');

function findPnpmPs1() {
  const appData = process.env.APPDATA;
  if (!appData) return null;
  const candidate = join(appData, 'npm', 'pnpm.ps1');
  if (fs.existsSync(candidate)) return candidate;
  return null;
}

function findPnpmCjs() {
  const pnpmDir = join(root, 'node_modules', '.pnpm');
  if (!fs.existsSync(pnpmDir)) return null;
  const entries = fs.readdirSync(pnpmDir);
  for (const e of entries) {
    if (!e.startsWith('pnpm@')) continue;
    const candidate = join(pnpmDir, e, 'node_modules', 'pnpm', 'bin', 'pnpm.cjs');
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function findElectronExe() {
  const pnpmDir = join(root, 'node_modules', '.pnpm');
  if (!fs.existsSync(pnpmDir)) return null;
  const entries = fs.readdirSync(pnpmDir);
  for (const e of entries) {
    if (!e.startsWith('electron@')) continue;
    const candidate = join(
      pnpmDir,
      e,
      'node_modules',
      'electron',
      'dist',
      process.platform === 'win32' ? 'electron.exe' : 'electron',
    );
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

// using execa for child processes for better cross-platform behavior

function waitForVite(url, timeout = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    (function check() {
      http
        .get(url, (res) => {
          if (res.statusCode === 200) return resolve();
          retry();
        })
        .on('error', retry);
      function retry() {
        if (Date.now() - start > timeout) return reject(new Error('timeout waiting for vite'));
        setTimeout(check, 500);
      }
    })();
  });
}

(async () => {
  console.log('Starting renderer Vite server...');
  // start renderer Vite server via pnpm using execa
  const pnpmPs1 = findPnpmPs1();
  const pnpmCjs = findPnpmCjs();
  let vite;
  if (process.platform === 'win32' && pnpmCjs) {
    vite = execa('node', [pnpmCjs, 'exec', 'vite', '--port', '5173'], {
      cwd: rendererDir,
      stdio: 'inherit',
      shell: false,
    });
  } else if (process.platform === 'win32' && pnpmPs1) {
    vite = execa(
      'powershell',
      [
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-Command',
        `& '${pnpmPs1}' exec vite --port 5173`,
      ],
      {
        cwd: rendererDir,
        stdio: 'inherit',
        shell: false,
      },
    );
  } else {
    vite = execa('pnpm', ['exec', 'vite', '--port', '5173'], {
      cwd: rendererDir,
      stdio: 'inherit',
      shell: false,
    });
  }

  console.log('Building electron main/preload (initial build)...');
  // Do an initial build of main/preload. We'll watch source files and rebuild on change.
  async function runBuild() {
    // execa will throw on non-zero exit code
    if (process.platform === 'win32' && pnpmCjs) {
      await execa('node', [pnpmCjs, 'exec', 'electron-vite', 'build'], {
        cwd: desktopDir,
        stdio: 'inherit',
        shell: false,
      });
    } else if (process.platform === 'win32' && pnpmPs1) {
      await execa(
        'powershell',
        [
          '-NoProfile',
          '-ExecutionPolicy',
          'Bypass',
          '-Command',
          `& '${pnpmPs1}' exec electron-vite build`,
        ],
        {
          cwd: desktopDir,
          stdio: 'inherit',
          shell: false,
        },
      );
    } else {
      await execa('pnpm', ['exec', 'electron-vite', 'build'], {
        cwd: desktopDir,
        stdio: 'inherit',
        shell: false,
      });
    }
  }

  try {
    await runBuild();
  } catch (err) {
    console.error('Initial build failed:', err);
  }

  try {
    await waitForVite('http://127.0.0.1:5173/');
    console.log('Vite ready — starting Electron');
  } catch (err) {
    console.error('Vite did not become ready:', err);
    process.exit(1);
  }

  const electronExe = findElectronExe();
  let electron;
  if (!electronExe) {
    console.error(
      'Electron executable not found in pnpm store. Falling back to pnpm exec electron',
    );
    // fallback to pnpm exec electron
    electron = execa(
      'pnpm',
      ['exec', 'electron', '--', '.', '--user-data-dir=./.electron_user_data'],
      {
        cwd: desktopDir,
        stdio: 'inherit',
        shell: false,
      },
    );
  } else {
    electron = execa(electronExe, ['.', '--user-data-dir=./.electron_user_data'], {
      cwd: desktopDir,
      stdio: 'inherit',
      shell: false,
    });
  }

  // Watch main and preload sources for changes and rebuild+restart Electron
  const watchPaths = [join(desktopDir, 'src', 'main'), join(desktopDir, 'src', 'preload')];
  let rebuildTimer = null;
  const debounceMs = 250;

  function scheduleRebuild() {
    if (rebuildTimer) clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(async () => {
      console.log('Change detected — rebuilding main/preload...');
      try {
        await runBuild();
        console.log('Rebuild succeeded — restarting Electron');
        try {
          electron.kill('SIGTERM');
        } catch {}
        if (electronExe) {
          electron = execa(electronExe, ['.', '--user-data-dir=./.electron_user_data'], {
            cwd: desktopDir,
            stdio: 'inherit',
            shell: false,
          });
        } else {
          electron = execa(
            'pnpm',
            ['exec', 'electron', '--', '.', '--user-data-dir=./.electron_user_data'],
            {
              cwd: desktopDir,
              stdio: 'inherit',
              shell: false,
            },
          );
        }
      } catch (err) {
        console.error('Rebuild failed:', err);
      }
    }, debounceMs);
  }

  for (const p of watchPaths) {
    try {
      fs.watch(p, { recursive: true }, () => scheduleRebuild());
    } catch (err) {
      // ignore watch errors
    }
  }

  function shutdown() {
    console.log('Shutting down child processes...');
    try {
      electron.kill();
    } catch {}
    try {
      if (vite && vite.kill) vite.kill();
    } catch {}
    process.exit();
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
})();
