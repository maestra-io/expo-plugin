import { AndroidConfig, ConfigPlugin, withAndroidManifest } from "expo/config-plugins";
import type { MaestraPluginProps } from "../maestraTypes";
import { ANDROID_CONSTANTS } from "../helpers/androidConstants";
import { addManifestMetaData } from "./utils";

export const withLegacyDatabase: ConfigPlugin<MaestraPluginProps> = (config, props = {}) => {
    return withAndroidManifest(config, (manifestConfig) => {
        const name = ANDROID_CONSTANTS.LEGACY_DATABASE_NAME_META_DATA;
        if (props.androidLegacyDatabaseName) {
            return addManifestMetaData(manifestConfig, name, props.androidLegacyDatabaseName);
        }
        // An entry from an earlier prebuild must not outlive the option.
        const mainApp = AndroidConfig.Manifest.getMainApplicationOrThrow(manifestConfig.modResults);
        AndroidConfig.Manifest.removeMetaDataItemFromMainApplication(mainApp, name);
        return manifestConfig;
    });
};
