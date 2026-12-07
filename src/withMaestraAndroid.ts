import { ConfigPlugin } from "expo/config-plugins";
import { MaestraPushProviders } from "./maestraTypes";
import type { MaestraPluginProps } from "./maestraTypes";
import { withFirebase } from "./android/withFirebase";
import { addMaestraDependencies } from "./android/withMaestraDependencies";
import { withResources } from "./android/withResources";
import { withExpoNotification } from "./android/withExpoNotification";
import { withLegacyDatabase } from "./android/withLegacyDatabase";

export const withMaestraAndroid: ConfigPlugin<MaestraPluginProps> = (config, props = {}) => {
    config = addMaestraDependencies(config, props);
    config = withResources(config, props);
    config = withLegacyDatabase(config, props);

    const providerHandlers = [
        {
            provider: MaestraPushProviders.Firebase,
            handler: withFirebase,
        },
    ] as const;

    config = providerHandlers
        .filter(({ provider }) => props.androidPushProviders?.includes(provider))
        .reduce((acc, { handler }) => handler(acc, props), config);
    
    config = withExpoNotification(config, props);

    return config;
};
