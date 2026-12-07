export const MaestraPushProviders = {
    Firebase: "firebase",
} as const;

export type MaestraPushProvider = typeof MaestraPushProviders[keyof typeof MaestraPushProviders];

export type MaestraPluginProps = {
    androidPushProviders?: MaestraPushProvider[];
    googleServicesFilePath?: string;
    androidChannelId?: string;
    androidChannelName?: string;
    androidChannelDescription?: string;
    androidLegacyDatabaseName?: string;
    smallIcon?: string;
    smallIconAccentColor?: string;
    iosMode?: "development" | "production";
    iosDevTeam?: string;
    iosDeploymentTarget?: string;
    iosNseFilePath?: string;
    iosNceFilePath?: string;
    iosAppGroupId?: string;
    iosLegacyAppGroup?: string;
    nativeRequestPermission?: boolean;
    usedExpoNotification?: boolean;
};


