// oxlint-disable no-use-before-define
import type { ConfigContext, ExpoConfig } from 'expo/config';
import { AndroidConfig, withAppBuildGradle, withGradleProperties } from 'expo/config-plugins';

import { version } from './package.json';
import { applyLocaleFilters } from './src/util/apk-size.ts';

const env: 'production' | 'preview' | 'development' =
  (process.env.EXPO_PUBLIC_ENVIRONMENT as any) ?? 'development';

module.exports = ({ config }: ConfigContext): Partial<ExpoConfig> => ({
  ...config,
  name: getAppName(config.name),
  version,
  android: {
    ...config.android,
    permissions: getPermissions(config.android?.permissions),
    package: getPackageName(config.android?.package),
  },
  ios: {
    ...config.ios,
    bundleIdentifier: getPackageName(config.ios?.bundleIdentifier),
  },
  plugins: getPlugins(config.plugins),
});

function getAppName(name: string | undefined) {
  if (!name) return name;
  if (env !== 'production') return `${name} (${env})`;
  return name;
}

function getPackageName(packageName: string | undefined) {
  if (!packageName) return packageName;
  if (env !== 'production') return `${packageName}.${env}`;
  return packageName;
}

function getPermissions(permissions: string[] | undefined = []) {
  return Array.from(new Set([...permissions, 'android.permission.RECORD_AUDIO']));
}

function getPlugins(plugins: (string | [] | [string] | [string, any])[] | undefined = []) {
  if (env === 'development')
    plugins.push([
      'expo-dev-client',
      {
        launchMode: 'most-recent',
      },
    ]);

  const withSizeReduction = (config: ExpoConfig) =>
    withApkSizeReduction(config, env !== 'development');
  plugins.push(withSizeReduction as any);

  return plugins;
}

const PRODUCTION_ARCHITECTURES = 'arm64-v8a';
const GRADLE_PROPERTIES: Record<string, string> = {
  'android.enableShrinkResourcesInReleaseBuilds': 'true',
  'expo.useLegacyPackaging': 'true',
  'expo.gif.enabled': 'false',
  'expo.webp.enabled': 'false',
};

function withApkSizeReduction(config: ExpoConfig, restrictArchitectures: boolean): ExpoConfig {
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
