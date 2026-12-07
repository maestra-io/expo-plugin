import * as path from "path";
import * as fs from "fs";
import { listFiles, prebuild, silenceConsole } from "./prebuild";
import * as api from "../src";
import { isMaestraPush } from "../src/runtime";
import { LEGACY_BRAND } from "../src/helpers/legacyNames";

silenceConsole();

describe("public API", () => {
    test("exports Maestra-named entry points", () => {
        expect(Object.keys(api).sort()).toEqual(
            ["MaestraPushProviders", "isMaestraPush", "validatePluginProps", "withMaestra", "withMaestraAndroid", "withMaestraIos"].sort()
        );
        expect(api.MaestraPushProviders).toEqual({ Firebase: "firebase" });
    });

    test("app.plugin.js resolves to withMaestra from the build output", () => {
        const source = fs.readFileSync(path.join(__dirname, "..", "app.plugin.js"), "utf8");
        expect(source).toContain('require("./build/withMaestra").default');
    });

    test("package is published as maestra-expo-plugin", () => {
        const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
        expect(pkg.name).toBe("maestra-expo-plugin");
    });
});

describe("isMaestraPush", () => {
    test("detects an iOS push by uniqueKey in the trigger payload", () => {
        const notification = { request: { trigger: { payload: { uniqueKey: "abc" } }, content: { data: {} } } };
        expect(isMaestraPush(notification)).toBe(true);
        expect(isMaestraPush({ notification, actionIdentifier: "default" })).toBe(true);
    });

    test("detects an Android push by uniq_push_key in the content data", () => {
        const notification = { request: { trigger: null, content: { data: { uniq_push_key: "abc" } } } };
        expect(isMaestraPush(notification)).toBe(true);
        expect(isMaestraPush({ notification })).toBe(true);
    });

    test("rejects other notifications and non-objects", () => {
        expect(isMaestraPush({ request: { trigger: { payload: {} }, content: { data: { other: 1 } } } })).toBe(false);
        expect(isMaestraPush(null)).toBe(false);
        expect(isMaestraPush("push")).toBe(false);
    });
});

describe("prop validation", () => {
    test("names the plugin in errors", () => {
        expect(() => api.validatePluginProps({ unknownProp: true } as any)).toThrow(
            /^Maestra Expo Plugin: Unknown property "unknownProp"/
        );
        expect(() => api.validatePluginProps({ androidPushProviders: ["apns"] } as any)).toThrow(
            'Maestra Expo Plugin: \'androidPushProviders\' contains invalid provider "apns". Valid providers are: firebase.'
        );
    });

    test("accepts iosLegacyAppGroup only as an App Group id", () => {
        expect(() => api.validatePluginProps({})).not.toThrow();
        expect(() => api.validatePluginProps({ iosLegacyAppGroup: "group.com.example.app" })).not.toThrow();
        for (const invalid of ["", "  ", "com.example.app", "group.", "group.a b", true, false]) {
            expect(() => api.validatePluginProps({ iosLegacyAppGroup: invalid } as any)).toThrow(
                /^Maestra Expo Plugin: 'iosLegacyAppGroup' must be the full id of the App Group/
            );
        }
    });

    test("accepts androidLegacyDatabaseName only as a database file name", () => {
        expect(() => api.validatePluginProps({ androidLegacyDatabaseName: "mindbox_db" })).not.toThrow();
        expect(() => api.validatePluginProps({ androidLegacyDatabaseName: "_db" })).not.toThrow();
        expect(() => api.validatePluginProps({ androidLegacyDatabaseName: "legacy-v2.db" })).not.toThrow();
        const invalidNames = ["", "  ", ".", "..", "a/b", "a\\b", "../db", "a b", "123", "1.5", "0x1F", "true", "False"];
        for (const invalid of [...invalidNames, true, 1]) {
            expect(() => api.validatePluginProps({ androidLegacyDatabaseName: invalid } as any)).toThrow(
                /^Maestra Expo Plugin: 'androidLegacyDatabaseName' must be the file name of the database/
            );
        }
    });
});

describe("generated native projects", () => {
    test("never mention the old brand without iosLegacyAppGroup and androidLegacyDatabaseName", async () => {
        const result = await prebuild({
            androidPushProviders: ["firebase"],
            googleServicesFilePath: "./credentials/google-services.json",
            androidChannelId: "channel_id",
            smallIcon: "./assets/notification_icon.xml",
            smallIconAccentColor: "#5DA600",
            usedExpoNotification: true,
            nativeRequestPermission: true,
        });
        const brand = new RegExp(LEGACY_BRAND, "i");
        const offending: string[] = [];
        for (const file of [...listFiles(path.join(result.root, "ios")), ...listFiles(path.join(result.root, "android"))]) {
            fs.readFileSync(file, "utf8")
                .split("\n")
                .filter((line) => brand.test(line))
                .forEach((line) => offending.push(`${path.relative(result.root, file)}: ${line.trim()}`));
        }
        expect(offending).toEqual([]);
        expect(JSON.stringify(result.config.extra)).not.toMatch(brand);
    });
});
