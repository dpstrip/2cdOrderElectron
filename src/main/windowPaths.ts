import { existsSync } from 'node:fs';
import path from 'node:path';

/** Resolves the renderer index for Forge packages and direct Vite builds. */
export function resolveRendererIndexPath(
  mainBuildDirectory: string,
  rendererName: string,
): string {
  const namedRendererPath = path.join(
    mainBuildDirectory,
    `../renderer/${rendererName}/index.html`,
  );
  if (existsSync(namedRendererPath)) {
    return namedRendererPath;
  }

  return path.join(mainBuildDirectory, '../renderer/index.html');
}
