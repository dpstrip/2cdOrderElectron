import { contextBridge } from 'electron';
import type { AppInfo } from '../shared/appInfo';

const appInfo: AppInfo = {
  name: 'Falling-Objects',
  version: '1.0.0',
};

contextBridge.exposeInMainWorld('fallingObjects', {
  getAppInfo: (): AppInfo => appInfo,
});
