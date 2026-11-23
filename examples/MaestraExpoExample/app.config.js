const fs = require('fs');
const path = require('path');

// Git-ignored per-developer overrides, so personal EAS / Maestra values stay out of app.json.
const LOCAL_CONFIG_PATH = path.join(__dirname, 'example.config.json');

function readLocalConfig() {
  if (!fs.existsSync(LOCAL_CONFIG_PATH)) {
    return {};
  }
  return JSON.parse(fs.readFileSync(LOCAL_CONFIG_PATH, 'utf8'));
}

module.exports = ({ config }) => {
  const local = readLocalConfig();
  const maestra = {
    domain: local.domain,
    iosEndpointId: local.iosEndpointId,
    androidEndpointId: local.androidEndpointId,
  };
  const hasMaestraOverrides = Object.values(maestra).some((value) => value !== undefined);

  return {
    ...config,
    owner: local.owner ?? config.owner,
    ios: { ...config.ios, bundleIdentifier: local.iosBundleIdentifier ?? config.ios?.bundleIdentifier },
    android: { ...config.android, package: local.androidPackage ?? config.android?.package },
    extra: {
      ...config.extra,
      ...(local.easProjectId !== undefined && {
        eas: { ...config.extra?.eas, projectId: local.easProjectId },
      }),
      ...(hasMaestraOverrides && { maestra }),
    },
  };
};
