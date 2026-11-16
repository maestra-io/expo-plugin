import { ConfigPlugin } from "@expo/config-plugins";
import type { MaestraPluginProps } from "./maestraTypes";
import withMaestraInfoPlist from "./ios/withInfoPlist";
import withMaestraEntitlements from "./ios/withEntitlements";
import withMaestraAppDelegate from "./ios/withAppDelegate";
import withMaestraPodfile from "./ios/withPodfile";
import withMaestraExtensions from "./ios/withExtensions";
import {
    IOS_NCE_PRODUCT_BUNDLE_ID_SUFFIX,
    IOS_NSE_PRODUCT_BUNDLE_ID_SUFFIX,
    IOS_TARGET_NCE_NAME,
    IOS_TARGET_NSE_NAME,
} from "./helpers/iosConstants";

export const withMaestraIos: ConfigPlugin<MaestraPluginProps> = (config, props = {}) => {
    config = withMaestraInfoPlist(config, props);
    config = withMaestraEntitlements(config, props);
    config = withMaestraAppDelegate(config, props);
    config = withMaestraExtensions(config, props);
    config = withMaestraPodfile(config, props);

    const mainBundleId = config.ios?.bundleIdentifier;
    if (!mainBundleId) {
        return config;
    }

    config.extra = config.extra ?? {};
    config.extra.eas = config.extra.eas ?? {};
    config.extra.eas.ios = config.extra.eas.ios ?? {};
    config.extra.eas.ios.targets = {
        ...(config.extra.eas.ios.targets ?? {}),
        [IOS_TARGET_NSE_NAME]: {
            bundleIdentifier: `${mainBundleId}${IOS_NSE_PRODUCT_BUNDLE_ID_SUFFIX}`,
        },
        [IOS_TARGET_NCE_NAME]: {
            bundleIdentifier: `${mainBundleId}${IOS_NCE_PRODUCT_BUNDLE_ID_SUFFIX}`,
        },
    };

    return config;
};