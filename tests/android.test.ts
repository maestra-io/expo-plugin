import { AndroidConfig } from "expo/config-plugins";
import * as path from "path";
import { ANDROID_PACKAGE, prebuild, runMods, silenceConsole } from "./prebuild";
import { addExpoNotificationDependencies } from "../src/android/withExpoNotification";

silenceConsole();

const APP_GRADLE = "android/app/build.gradle";
const PROJECT_GRADLE = "android/build.gradle";
const MANIFEST = "android/app/src/main/AndroidManifest.xml";
const VALUES = "android/app/src/main/res/values";
const SERVICE_FILE = "android/app/src/main/java/com/helloworld/MaestraExpoFirebaseService.kt";
const LEGACY_DATABASE_META_DATA = "io.maestra.sdk.LEGACY_DATABASE_NAME";

async function readMainApplication(root: string): Promise<any> {
    const manifest = await AndroidConfig.Manifest.readAndroidManifestAsync(path.join(root, MANIFEST));
    return AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
}

async function readMetaData(root: string): Promise<Record<string, string | undefined>> {
    const manifest = await AndroidConfig.Manifest.readAndroidManifestAsync(path.join(root, MANIFEST));
    const metaData = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest)["meta-data"] ?? [];
    return Object.fromEntries(metaData.map((m) => [m.$["android:name"], m.$["android:value"]]));
}

describe("Android legacy database option", () => {
    test("androidLegacyDatabaseName writes the LEGACY_DATABASE_NAME meta-data", async () => {
        const result = await prebuild({ androidLegacyDatabaseName: "mindbox_db" }, ["android"]);
        expect((await readMetaData(result.root))[LEGACY_DATABASE_META_DATA]).toBe("mindbox_db");
        expect(result.read(MANIFEST).split(LEGACY_DATABASE_META_DATA).length - 1).toBe(1);
    });

    test("no LEGACY_DATABASE_NAME meta-data without androidLegacyDatabaseName", async () => {
        const result = await prebuild({}, ["android"]);
        expect(result.read(MANIFEST)).not.toContain(LEGACY_DATABASE_META_DATA);
    });

    test("a hand-added LEGACY_DATABASE_NAME meta-data is kept without androidLegacyDatabaseName", async () => {
        const first = await prebuild({}, ["android"]);
        const manifestPath = path.join(first.root, MANIFEST);
        const manifest = await AndroidConfig.Manifest.readAndroidManifestAsync(manifestPath);
        const mainApp = AndroidConfig.Manifest.getMainApplicationOrThrow(manifest);
        AndroidConfig.Manifest.addMetaDataItemToMainApplication(mainApp, LEGACY_DATABASE_META_DATA, "mindbox_db");
        await AndroidConfig.Manifest.writeAndroidManifestAsync(manifestPath, manifest);

        const second = await runMods(first.root, {}, ["android"]);
        expect((await readMetaData(second.root))[LEGACY_DATABASE_META_DATA]).toBe("mindbox_db");
    });
});

describe("Android, Firebase without expo-notifications", () => {
    let result: Awaited<ReturnType<typeof prebuild>>;

    beforeAll(async () => {
        jest.spyOn(console, "log").mockImplementation(() => undefined);
        jest.spyOn(console, "warn").mockImplementation(() => undefined);
        result = await prebuild(
            {
                androidPushProviders: ["firebase"],
                googleServicesFilePath: "./credentials/google-services.json",
                androidChannelId: "channel_id",
                androidChannelName: "Channel & name",
                androidChannelDescription: "Channel description",
                smallIcon: "./assets/notification_icon.xml",
                smallIconAccentColor: "#5DA600",
            },
            ["android"]
        );
    });

    test("app build.gradle depends on the Maestra Firebase starter only", () => {
        const gradle = result.read(APP_GRADLE);
        expect(gradle.match(/implementation 'io\.maestra:[^']+'/g)).toEqual([
            "implementation 'io.maestra:maestra-firebase-starter'",
        ]);
    });

    test("Gradle files get the Google Services plugin and classpath", () => {
        const appGradle = result.read(APP_GRADLE);
        expect(appGradle.startsWith('apply plugin: "com.android.application"\n')).toBe(true);
        expect(appGradle).toContain("apply plugin: 'com.google.gms.google-services'");
        const projectGradle = result.read(PROJECT_GRADLE);
        expect(projectGradle).toContain('classpath "com.google.gms:google-services:4.4.0"');
        expect(projectGradle.match(/^\s*maven \{/gm)).toEqual(["    maven {"]);
    });

    test("google-services.json is copied next to the app module", () => {
        expect(result.exists("android/app/google-services.json")).toBe(true);
    });

    test("resources use maestra_* names", () => {
        const strings = result.read(`${VALUES}/strings.xml`);
        expect(strings).toContain('<string name="maestra_default_channel_id">channel_id</string>');
        expect(strings).toContain('<string name="maestra_default_channel_name">Channel &amp; name</string>');
        expect(strings).toContain('<string name="maestra_default_channel_description">Channel description</string>');
        expect(result.read(`${VALUES}/colors.xml`)).toContain(
            '<color name="maestra_default_notification_color">#5DA600</color>'
        );
        expect(result.exists("android/app/src/main/res/drawable/maestra_notification_small_icon.xml")).toBe(true);
    });

    test("no Firebase service swap without expo-notifications", () => {
        expect(result.exists(SERVICE_FILE)).toBe(false);
    });
});

describe("Android, Firebase with expo-notifications", () => {
    let result: Awaited<ReturnType<typeof prebuild>>;

    beforeAll(async () => {
        jest.spyOn(console, "log").mockImplementation(() => undefined);
        jest.spyOn(console, "warn").mockImplementation(() => undefined);
        result = await prebuild(
            {
                androidPushProviders: ["firebase"],
                googleServicesFilePath: "./credentials/google-services.json",
                usedExpoNotification: true,
            },
            ["android"]
        );
    });

    test("the Firebase starter is replaced by the SDK modules the service needs", () => {
        const gradle = result.read(APP_GRADLE);
        expect(gradle).not.toContain("maestra-firebase-starter");
        expect(gradle).toContain("implementation 'io.maestra:mobile-sdk'");
        expect(gradle).toContain("implementation 'io.maestra:maestra-firebase'");
        expect(gradle).toContain("implementation 'io.maestra:maestra-sdk-starter-core'");
        // Versioned: AGP 9 fails the release build on a versionless line; matches Firebase BoM 33.7.0.
        expect(gradle).toContain("implementation 'com.google.firebase:firebase-messaging:24.1.0'");
    });

    test("MaestraExpoFirebaseService is generated in the app package and routes to MaestraCoreStarter", () => {
        const service = result.read(SERVICE_FILE);
        expect(service.startsWith(`package ${ANDROID_PACKAGE}\n\n`)).toBe(true);
        expect(service).toContain("import io.maestra.maestra_firebase.MaestraFirebase");
        expect(service).toContain("import io.maestra.maestra_sdk_starter_core.MaestraCoreStarter");
        expect(service).toContain("class MaestraExpoFirebaseService : ExpoFirebaseMessagingService()");
        expect(service).toContain("if (MaestraFirebase.isMaestraPush(remoteMessage)) {");
        expect(service).toContain("MaestraCoreStarter.onMessageReceived(application, remoteMessage)");
        expect(service).toContain("MaestraCoreStarter.onNewToken(applicationContext, token, MaestraFirebase)");
    });

    test("manifest swaps the Expo FCM service for MaestraExpoFirebaseService", async () => {
        const services: any[] = (await readMainApplication(result.root)).service ?? [];
        const byName = Object.fromEntries(services.map((s) => [s.$["android:name"], s]));
        expect(byName["expo.modules.notifications.service.ExpoFirebaseMessagingService"].$["tools:node"]).toBe("remove");
        const maestra = byName[`${ANDROID_PACKAGE}.MaestraExpoFirebaseService`];
        expect(maestra.$["android:exported"]).toBe("false");
        expect(maestra["intent-filter"][0].action[0].$["android:name"]).toBe("com.google.firebase.MESSAGING_EVENT");
    });
});

describe("Android, expo-notifications dependencies in app/build.gradle", () => {
    const gradleWith = (deps: string): string => `android {\n}\n\ndependencies {\n${deps}}\n`;

    test.each([
        ["unversioned, single quotes", "    implementation 'com.google.firebase:firebase-messaging'\n"],
        ["other version, double quotes", '    implementation "com.google.firebase:firebase-messaging:23.4.0"\n'],
    ])("keeps an existing firebase-messaging declaration (%s)", (_, existing) => {
        const result = addExpoNotificationDependencies(gradleWith(existing));
        expect(result.split("firebase-messaging").length - 1).toBe(1);
        expect(result).toContain(existing);
        expect(result).toContain("implementation 'io.maestra:mobile-sdk'");
    });

    test("keeps a versioned Maestra SDK declaration", () => {
        const result = addExpoNotificationDependencies(gradleWith("    implementation 'io.maestra:mobile-sdk:3.0.0'\n"));
        expect(result.split("io.maestra:mobile-sdk").length - 1).toBe(1);
    });

    test("adds the versioned firebase-messaging coordinate when absent", () => {
        const result = addExpoNotificationDependencies(gradleWith(""));
        expect(result).toContain("implementation 'com.google.firebase:firebase-messaging:24.1.0'");
        expect(addExpoNotificationDependencies(result)).toBe(result);
    });
});
