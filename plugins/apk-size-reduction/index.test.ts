import { describe, expect, it } from 'vitest';

import { applyLocaleFilters, getGradleProperties } from './index';

describe('getGradleProperties', () => {
  it('defaults gif and webp to disabled', () => {
    expect(getGradleProperties({}, false)).toEqual({
      'android.enableShrinkResourcesInReleaseBuilds': 'true',
      'expo.useLegacyPackaging': 'true',
      'expo.gif.enabled': 'false',
      'expo.webp.enabled': 'false',
    });
  });

  it('uses enabled values from props', () => {
    const properties = getGradleProperties({ enableGif: true, enableWebp: true }, false);
    expect(properties['expo.gif.enabled']).toBe('true');
    expect(properties['expo.webp.enabled']).toBe('true');
  });

  it('restricts architectures only when requested', () => {
    expect(getGradleProperties({}, true)).toMatchObject({
      reactNativeArchitectures: 'arm64-v8a',
    });
    expect(getGradleProperties({}, false)).not.toHaveProperty('reactNativeArchitectures');
  });
});

describe('applyLocaleFilters', () => {
  it('adds given locales to androidResources', () => {
    const contents = applyLocaleFilters('androidResources { }', ['en', 'it']);
    expect(contents).toContain('localeFilters.addAll(["en","it"])');
    expect(contents).toContain('androidResources {');
  });

  it('does not add locale filters twice', () => {
    const once = applyLocaleFilters('androidResources { }', ['en']);
    expect(applyLocaleFilters(once, ['it'])).toBe(once);
  });
});
