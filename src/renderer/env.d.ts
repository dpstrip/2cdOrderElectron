import type { FallingObjectsApi } from '../shared/simulationApi';

declare global {
  interface Window {
    fallingObjects: FallingObjectsApi;
  }
}
