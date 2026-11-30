import { ConfigPlugin, withAndroidManifest, withDangerousMod } from "@expo/config-plugins";
import type { MaestraPluginProps } from "../maestraTypes";
import { addManifestMetaData, withErrorHandling, logWarning } from "./utils";
import { copyNotificationIcon, writeMaestraStringsResources, writeMaestraColorResource } from "./utils/resourceUtils";

export const withResources: ConfigPlugin<MaestraPluginProps> = (config, props = {}) => {
    config = withDangerousMod(config, ["android", async (modConfig) => {
        const projectRoot = modConfig.modRequest.projectRoot;
        const androidProjectRoot = modConfig.modRequest.platformProjectRoot;

        await withErrorHandling("write Maestra strings.xml", async () => {
            await writeMaestraStringsResources(androidProjectRoot, {
                androidChannelId: props.androidChannelId,
                androidChannelName: props.androidChannelName,
                androidChannelDescription: props.androidChannelDescription,
            });
        });

        await withErrorHandling("write Maestra colors.xml", async () => {
            await writeMaestraColorResource(androidProjectRoot, props.smallIconAccentColor);
        });

        await withErrorHandling("copy Maestra notification icon", async () => {
            await copyNotificationIcon(projectRoot, androidProjectRoot, props.smallIcon);
        });

        return modConfig;
    }]);
    return config;
};


