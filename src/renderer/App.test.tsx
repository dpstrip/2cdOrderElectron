import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

describe('simulation input screen', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the free-fall form with approved defaults and controls', () => {
    vi.stubGlobal('window', {
      fallingObjects: {
        getAppInfo: () => ({ name: 'Falling-Objects', version: '1.0.0' }),
        onSimulationEvent: () => () => {},
      },
    });

    const markup = renderToStaticMarkup(<App />);

    expect(markup).toContain('Scenario');
    expect(markup).toContain('Free fall');
    expect(markup).toContain('Initial height');
    expect(markup).toContain('name="initialHeight"');
    expect(markup).toContain('value="100"');
    expect(markup).toContain('name="initialSpeed"');
    expect(markup).toContain('name="gravityMagnitude"');
    expect(markup).toContain('value="9.81"');
    expect(markup).toContain('name="integrationStep"');
    expect(markup).toContain('value="0.01"');
    expect(markup).toContain('name="maximumDuration"');
    expect(markup).toContain('name="sampleInterval"');
    expect(markup).toContain('Euler');
    expect(markup).toContain('RK4');
    expect(markup).toContain('Run simulation');
    expect(markup).toContain('Reset');
    expect(markup).toContain('Cancel');
    expect(markup).toContain('Export CSV');
  });
});
