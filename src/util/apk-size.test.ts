import { describe, expect, it } from 'vitest';

import { LANGUAGE } from '../type/enum';
import { LOCALES, applyLocaleFilters } from './apk-size';

const TEMPLATE = `    androidResources {
        ignoreAssetsPattern '!.svn:!.git:!.ds_store'
    }
`;

describe('applyLocaleFilters', () => {
  it('covers every language the app supports', () => {
    expect(LOCALES).toEqual(Object.values(LANGUAGE));
  });

  it('inserts localeFilters for every supported language', () => {
    const result = applyLocaleFilters(TEMPLATE);
    expect(result).toContain('localeFilters.addAll(["en","it"])');
    expect(result).toContain("ignoreAssetsPattern '!.svn");
  });

  it('keeps the rest of the build script unchanged', () => {
    expect(
      applyLocaleFilters(TEMPLATE).replace('        localeFilters.addAll(["en","it"])\n', ''),
    ).toBe(TEMPLATE);
  });

  it('is idempotent when prebuild runs again', () => {
    const once = applyLocaleFilters(TEMPLATE);
    expect(applyLocaleFilters(once)).toBe(once);
  });
});
