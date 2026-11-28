import type { AppInfo } from '../shared/appInfo';
import type { ReactElement } from 'react';

export function App(): ReactElement {
  const appInfo: AppInfo = window.fallingObjects.getAppInfo();

  return (
    <main>
      <h1>{appInfo.name}</h1>
      <p>Numerical falling-object simulator</p>
      <p>Version {appInfo.version}</p>
    </main>
  );
}
