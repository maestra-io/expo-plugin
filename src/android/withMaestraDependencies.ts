import { ConfigPlugin, withAppBuildGradle } from "@expo/config-plugins";
import type { MaestraPluginProps, MaestraPushProvider } from "../maestraTypes";
import { ANDROID_CONSTANTS } from "../helpers/androidConstants";

const libraryMap: Record<MaestraPushProvider, string> = {
    firebase: "io.maestra:maestra-firebase-starter",
};

export const addMaestraDependencies: ConfigPlugin<MaestraPluginProps> = (config, props = {}) => {
    if (!props.androidPushProviders || props.androidPushProviders.length === 0) {
        return config;
    }
    
    const shouldRemoveFirebaseStarter = props.usedExpoNotification === true && props.androidPushProviders.includes("firebase");
    const providersToAdd = shouldRemoveFirebaseStarter 
        ? props.androidPushProviders.filter(provider => provider !== "firebase")
        : props.androidPushProviders;
    
    if (providersToAdd.length === 0) {
        return config;
    }
    
    return withAppBuildGradle(config, (buildGradle) => {
        const contents = buildGradle.modResults.contents;
        const dependencies = providersToAdd.map(provider => `    ${ANDROID_CONSTANTS.IMPLEMENTATION} '${libraryMap[provider as MaestraPushProvider]}'`).join('\n');
        buildGradle.modResults.contents = buildGradle.modResults.contents.replace(
            /(\s*)dependencies\s*\{/,
            `$1dependencies {\n${dependencies}`
        );

        return buildGradle;
    });
};



