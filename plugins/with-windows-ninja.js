const { withAppBuildGradle } = require('@expo/config-plugins');

const MARKER = '// Use modern Ninja for Windows long paths.';
const DEFAULT_CONFIG_END = '\n    }\n    signingConfigs {';

module.exports = function withWindowsNinja(config) {
  return withAppBuildGradle(config, (config) => {
    let contents = config.modResults.contents;

    if (contents.includes(MARKER)) {
      return config;
    }

    if (!contents.includes(DEFAULT_CONFIG_END)) {
      throw new Error(
        'Could not find the Android defaultConfig block to configure Windows Ninja.',
      );
    }

    const cmakeOptions = `
        ${MARKER}
        if (System.getProperty("os.name").toLowerCase().contains("windows")) {
            externalNativeBuild {
                cmake {
                    arguments "-DCMAKE_MAKE_PROGRAM=C:/ninja/ninja.exe", "-DCMAKE_OBJECT_PATH_MAX=1024"
                }
            }
        }`;

    contents = contents.replace(
      DEFAULT_CONFIG_END,
      `${cmakeOptions}${DEFAULT_CONFIG_END}`,
    );
    config.modResults.contents = contents;

    return config;
  });
};
