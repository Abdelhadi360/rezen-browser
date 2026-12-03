const IS_DEV = process.env.APP_VARIANT === 'development';

module.exports = ({ config }) => {
  if (!IS_DEV) {
    return config;
  }

  const bundleIdentifier = config.ios.bundleIdentifier;
  const appExtensions = config.extra?.eas?.build?.experimental?.ios?.appExtensions;

  return {
    ...config,
    name: `${config.name} (Dev)`,
    ios: {
      ...config.ios,
      bundleIdentifier: `${bundleIdentifier}.dev`,
    },
    android: {
      ...config.android,
      package: `${config.android.package}.dev`,
    },
    ...(appExtensions
      ? {
          extra: {
            ...config.extra,
            eas: {
              ...config.extra.eas,
              build: {
                ...config.extra.eas.build,
                experimental: {
                  ...config.extra.eas.build.experimental,
                  ios: {
                    ...config.extra.eas.build.experimental.ios,
                    appExtensions: appExtensions.map((extension) => ({
                      ...extension,
                      bundleIdentifier: extension.bundleIdentifier.replace(
                        bundleIdentifier,
                        `${bundleIdentifier}.dev`,
                      ),
                      entitlements: {
                        ...extension.entitlements,
                        'com.apple.security.application-groups':
                          extension.entitlements['com.apple.security.application-groups']?.map(
                            (group) => `${group}.dev`,
                          ),
                      },
                    })),
                  },
                },
              },
            },
          },
        }
      : {}),
  };
};