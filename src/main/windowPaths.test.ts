import path from 'node:path';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { describe, expect, it } from 'vitest';
import { resolveRendererIndexPath } from './windowPaths';

describe('renderer window paths', () => {
  it('prefers the named Electron Forge renderer path', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'falling-objects-'));
    try {
      const rendererDir = path.join(root, 'renderer', 'main_window');
      mkdirSync(rendererDir, { recursive: true });
      const namedPath = path.join(rendererDir, 'index.html');
      writeFileSync(namedPath, '<html></html>');

      expect(
        resolveRendererIndexPath(path.join(root, 'build'), 'main_window'),
      ).toBe(namedPath);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('falls back to the direct Vite renderer index', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'falling-objects-'));
    try {
      const rendererDir = path.join(root, 'renderer');
      mkdirSync(rendererDir, { recursive: true });
      const directPath = path.join(rendererDir, 'index.html');
      writeFileSync(directPath, '<html></html>');

      expect(
        resolveRendererIndexPath(path.join(root, 'build'), 'main_window'),
      ).toBe(directPath);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
