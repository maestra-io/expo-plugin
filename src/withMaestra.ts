import { ConfigPlugin, withAppBuildGradle } from "@expo/config-plugins";
import { withMaestraAndroid } from "./withMaestraAndroid";
import { withMaestraIos } from "./withMaestraIos";
import { validatePluginProps } from "./utils/validation";
import { configureMaestraEasCredentials } from "./helpers/easCredentialsConfig";
import type { MaestraPluginProps } from "./maestraTypes";

const withMaestra: ConfigPlugin<MaestraPluginProps> = (config, props = {}) => {
  validatePluginProps(props);

  config = {
    ...config,
    extra: configureMaestraEasCredentials(config, props)
  };
  
  config = withMaestraAndroid(config, props);
  config = withMaestraIos(config, props);
  return config;
};

export default withMaestra;
export { validatePluginProps };
