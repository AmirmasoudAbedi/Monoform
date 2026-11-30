import MakerNsis from 'electron-forge-maker-nsis';
import { MakerZIP } from '@electron-forge/maker-zip';
import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerRpm } from '@electron-forge/maker-rpm';
import { VitePlugin } from '@electron-forge/plugin-vite';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseV1Options, FuseVersion } from '@electron/fuses';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const windowsIcon = path.join(projectRoot, 'assets', 'monoform-icon.ico');
const electronZipDir = process.env.MONOFORM_ELECTRON_ZIP_DIR
  ? path.resolve(process.env.MONOFORM_ELECTRON_ZIP_DIR)
  : undefined;
// Keep Forge and NSIS build staging inside the writable output folder.
process.env.TEMP = path.join(projectRoot, 'out');
process.env.TMP = process.env.TEMP;

const config = {
  packagerConfig: {
    asar: true,
    icon: path.join(projectRoot, 'assets', 'monoform-icon'),
    ...(electronZipDir ? { electronZipDir } : {}),
    // The main process loads the window and tray icons from disk at runtime.
    // Keep them next to app.asar so they survive packaging.
    extraResource: [path.join(projectRoot, 'assets')],
    tmpdir: path.join(projectRoot, 'out', '.forge-temp'),
  },
  rebuildConfig: {},
  makers: [
    new MakerNsis({
      include: path.join(projectRoot, 'installer.nsh'),
      oneClick: false,
      perMachine: false,
      allowElevation: false,
      allowToChangeInstallationDirectory: true,
      installerIcon: windowsIcon,
      uninstallerIcon: null,
      installerHeaderIcon: windowsIcon,
      createDesktopShortcut: true,
      createStartMenuShortcut: true,
      shortcutName: 'Monoform',
      uninstallDisplayName: 'Monoform',
      artifactName: 'Monoform-Setup-${version}.${ext}',
      deleteAppDataOnUninstall: false,
      runAfterFinish: true,
      publish: null,
    }),
    new MakerZIP({}, ['darwin']),
    new MakerRpm({}),
    new MakerDeb({}),
  ],
  plugins: [
    new VitePlugin({
      // `build` can specify multiple entry builds, which can be Main process, Preload scripts, Worker process, etc.
      // If you are familiar with Vite configuration, it will look really familiar.
      build: [
        {
          // `entry` is just an alias for `build.lib.entry` in the corresponding file of `config`.
          entry: 'src/main.js',
          config: 'vite.main.config.mjs',
          target: 'main',
        },
        {
          entry: 'src/preload.js',
          config: 'vite.preload.config.mjs',
          target: 'preload',
        },
      ],
      renderer: [
        {
          name: 'main_window',
          config: 'vite.renderer.config.mjs',
        },
      ],
    }),
    // Fuses are used to enable/disable various Electron functionality
    // at package time, before code signing the application
    new FusesPlugin({
      version: FuseVersion.V1,
      [FuseV1Options.RunAsNode]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
  ],
};

export default config;
