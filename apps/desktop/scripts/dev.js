#!/usr/bin/env node
const { spawn } = require('child_process');
const { join, resolve } = require('path');
const fs = require('fs');
const http = require('http');

const root = resolve(__dirname, '..', '..');
const rendererDir = resolve(root, 'packages', 'renderer');
const desktopDir = resolve(root, 'apps', 'desktop');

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

function startProcess(cmd, args, opts) {
  const p = spawn(cmd, args, Object.assign({ stdio: 'inherit', shell: false }, opts));
  p.on('exit', (code) => {
    console.log(`${cmd} exited with ${code}`);
  });
  return p;
}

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
  const vite = spawn('pnpm', ['exec', 'vite', '--port', '5173'], {
    cwd: rendererDir,
    stdio: 'inherit',
    shell: true,
  });

  console.log('Starting electron-vite watcher for main/preload builds...');
  const evBuild = spawn('pnpm', ['exec', 'electron-vite', 'build', '--watch'], {
    cwd: desktopDir,
    stdio: 'inherit',
    shell: true,
  });

  try {
    await waitForVite('http://127.0.0.1:5173/');
    console.log('Vite ready — starting Electron');
  } catch (err) {
    console.error('Vite did not become ready:', err);
    process.exit(1);
  }

  const electronExe = findElectronExe();
  if (!electronExe) {
    console.error(
      'Electron executable not found in pnpm store. Falling back to pnpm exec electron',
    );
    // fallback to pnpm exec electron
    spawn('pnpm', ['exec', 'electron', '--', '.', '--user-data-dir=./.electron_user_data'], {
      cwd: desktopDir,
      stdio: 'inherit',
      shell: true,
    });
    return;
  }

  const electron = spawn(electronExe, ['.', '--user-data-dir=./.electron_user_data'], {
    cwd: desktopDir,
    stdio: 'inherit',
    shell: false,
  });

  function shutdown() {
    console.log('Shutting down child processes...');
    try {
      electron.kill();
    } catch {}
    try {
      evBuild.kill();
    } catch {}
    try {
      vite.kill();
    } catch {}
    process.exit();
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
})();
