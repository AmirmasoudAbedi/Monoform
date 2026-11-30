import { spawn } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const useWindowsInstallerScript =
  process.platform === 'win32' && process.arch === 'x64';

const command = useWindowsInstallerScript
  ? 'powershell.exe'
  : path.join(
      projectRoot,
      'node_modules',
      '.bin',
      process.platform === 'win32' ? 'electron-forge.cmd' : 'electron-forge',
    );
const args = useWindowsInstallerScript
  ? [
      '-NoProfile',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      path.join(projectRoot, 'make-windows-installer.ps1'),
    ]
  : ['make', ...process.argv.slice(2)];

const child = spawn(command, args, {
  cwd: projectRoot,
  stdio: 'inherit',
  shell: process.platform === 'win32' && !useWindowsInstallerScript,
});

child.on('error', (error) => {
  console.error(error);
  process.exitCode = 1;
});

child.on('exit', (code, signal) => {
  if (signal) {
    console.error(`Make process stopped by signal: ${signal}`);
    process.exitCode = 1;
    return;
  }

  process.exitCode = code ?? 1;
});
