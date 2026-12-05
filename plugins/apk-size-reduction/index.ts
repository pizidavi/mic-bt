import type { ExpoConfig } from 'expo/config';
import { AndroidConfig, withAppBuildGradle, withGradleProperties } from 'expo/config-plugins';

const PRODUCTION_ARCHITECTURES = 'arm64-v8a';
const LOCALES = ['en', 'it'];
const GRADLE_PROPERTIES: Record<string, string> = {
  'android.enableShrinkResourcesInReleaseBuilds': 'true',
  'expo.useLegacyPackaging': 'true',
  'expo.gif.enabled': 'false',
  'expo.webp.enabled': 'false',
};

function applyLocaleFilters(contents: string): string {
  if (contents.includes('localeFilters')) return contents;
  return contents.replace(
    'androidResources {',
    `androidResources {\n        localeFilters.addAll(${JSON.stringify(LOCALES)})`,
  );
}

export default function withApkSizeReduction(config: ExpoConfig): ExpoConfig {
  const restrictArchitectures = process.env.EXPO_PUBLIC_ENVIRONMENT !== 'development';
  const withProperties = withGradleProperties(config, props => {
    const properties = restrictArchitectures
      ? { reactNativeArchitectures: PRODUCTION_ARCHITECTURES, ...GRADLE_PROPERTIES }
      : GRADLE_PROPERTIES;
    for (const [name, value] of Object.entries(properties)) {
      props.modResults = AndroidConfig.BuildProperties.updateAndroidBuildProperty(
        props.modResults,
        name,
        value,
      );
    }
    return props;
  });
  return withAppBuildGradle(withProperties, props => {
    props.modResults.contents = applyLocaleFilters(props.modResults.contents);
    return props;
  });
}
