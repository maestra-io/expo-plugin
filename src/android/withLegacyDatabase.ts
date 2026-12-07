import { ConfigPlugin, withAndroidManifest } from "expo/config-plugins";
import type { MaestraPluginProps } from "../maestraTypes";
import { ANDROID_CONSTANTS } from "../helpers/androidConstants";
import { addManifestMetaData } from "./utils";

export const withLegacyDatabase: ConfigPlugin<MaestraPluginProps> = (config, props = {}) => {
    return withAndroidManifest(config, (manifestConfig) => {
        if (!props.androidLegacyDatabaseName) {
            return manifestConfig;
        }
        return addManifestMetaData(
            manifestConfig,
            ANDROID_CONSTANTS.LEGACY_DATABASE_NAME_META_DATA,
            props.androidLegacyDatabaseName,
        );
    });
};
