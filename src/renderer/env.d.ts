interface FallingObjectsApi {
  getAppInfo(): import('../shared/appInfo').AppInfo;
}

interface Window {
  fallingObjects: FallingObjectsApi;
}
