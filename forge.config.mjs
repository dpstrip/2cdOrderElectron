import { VitePlugin } from '@electron-forge/plugin-vite';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { MakerZIP } from '@electron-forge/maker-zip';

export default {
  packagerConfig: {
    appBundleId: 'com.dpstrip.fallingobjects',
  },
  makers: [new MakerSquirrel({}), new MakerZIP({}, ['win32'])],
  plugins: [
    new VitePlugin({
      build: [
        {
          entry: 'src/main/main.ts',
          config: 'vite.main.config.mjs',
        },
        {
          entry: 'src/preload/preload.ts',
          config: 'vite.preload.config.mjs',
        },
        {
          entry: 'src/infrastructure/workers/simulationWorker.ts',
          config: 'vite.worker.config.mjs',
        },
      ],
      renderer: [
        {
          name: 'main_window',
          config: 'vite.renderer.config.mjs',
        },
      ],
    }),
  ],
};
