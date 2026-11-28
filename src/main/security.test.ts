import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

describe('Electron security baseline', () => {
  it('keeps renderer Node integration disabled and isolation enabled', () => {
    const source = readFileSync(path.join(__dirname, 'main.ts'), 'utf8');

    expect(source).toContain('contextIsolation: true');
    expect(source).toContain('nodeIntegration: false');
    expect(source).toContain('sandbox: true');
  });

  it('defines a restrictive local CSP', () => {
    const source = readFileSync(path.join(__dirname, 'main.ts'), 'utf8');
    expect(source).toContain("default-src 'self'");
    expect(source).not.toContain("script-src 'self' 'unsafe-eval'");
  });
});
