import type { ExpoConfig } from 'expo/config';
import {
  AndroidConfig,
  type ConfigPlugin,
  withAppBuildGradle,
  withGradleProperties,
} from 'expo/config-plugins';

const PRODUCTION_ARCHITECTURES = 'arm64-v8a';
const DEFAULT_LOCALES = ['en'];

export type ApkSizeReductionConfig = {
  locales?: string[];
  enableGif?: boolean;
  enableWebp?: boolean;
};

export function getGradleProperties(props: ApkSizeReductionConfig, restrictArchitectures: boolean) {
  const properties: Record<string, string> = {
    'android.enableShrinkResourcesInReleaseBuilds': 'true',
    'expo.useLegacyPackaging': 'true',
    'expo.gif.enabled': String(props.enableGif ?? false),
    'expo.webp.enabled': String(props.enableWebp ?? false),
  };
  return restrictArchitectures
    ? { reactNativeArchitectures: PRODUCTION_ARCHITECTURES, ...properties }
    : properties;
}

export function applyLocaleFilters(contents: string, locales: string[]): string {
  if (contents.includes('localeFilters')) return contents;
  return contents.replace(
    'androidResources {',
    `androidResources {\n        localeFilters.addAll(${JSON.stringify(locales)})`,
  );
}

const withApkSizeReduction: ConfigPlugin<ApkSizeReductionConfig> = (
  config: ExpoConfig,
  props: ApkSizeReductionConfig = {},
) => {
  const restrictArchitectures = process.env.EXPO_PUBLIC_ENVIRONMENT !== 'development';
  const withProperties = withGradleProperties(config, gradleProps => {
    for (const [name, value] of Object.entries(getGradleProperties(props, restrictArchitectures))) {
      gradleProps.modResults = AndroidConfig.BuildProperties.updateAndroidBuildProperty(
        gradleProps.modResults,
        name,
        value,
      );
    }
    return gradleProps;
  });
  const locales = props.locales ?? DEFAULT_LOCALES;
  return withAppBuildGradle(withProperties, buildGradleProps => {
    buildGradleProps.modResults.contents = applyLocaleFilters(
      buildGradleProps.modResults.contents,
      locales,
    );
    return buildGradleProps;
  });
};

export default withApkSizeReduction;
