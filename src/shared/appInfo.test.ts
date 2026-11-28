import { describe, expect, it } from 'vitest';
import type { AppInfo } from './appInfo';

describe('AppInfo contract', () => {
  it('requires stable application metadata', () => {
    const appInfo: AppInfo = {
      name: 'Falling-Objects',
      version: '1.0.0',
    };

    expect(appInfo.name).toBe('Falling-Objects');
  });
});
