export const LOCALES = ['en', 'it'];

export function applyLocaleFilters(contents: string): string {
  if (contents.includes('localeFilters')) return contents;
  return contents.replace(
    'androidResources {',
    `androidResources {\n        localeFilters.addAll(${JSON.stringify(LOCALES)})`,
  );
}
