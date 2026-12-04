import plist from "@expo/plist";
import { IOSConfig } from "expo/config-plugins";
import * as fs from "fs";
import * as path from "path";
import { BUNDLE_ID, prebuild, runMods, silenceConsole } from "./prebuild";
import { applySwiftModifications } from "../src/ios/withAppDelegate";
import { removeLegacyMaestraPods } from "../src/ios/withPodfile";
import { linkMaestraPackageProducts } from "../src/ios/swiftPackages";

silenceConsole();

const NEW_GROUP = `group.io.maestra.${BUNDLE_ID}`;
const LEGACY_GROUP = "group.com.example.legacy";
const NSE = "MaestraNotificationServiceExtension";
const NCE = "MaestraNotificationContentExtension";

const APP_ENTITLEMENTS = "ios/HelloWorld/HelloWorld.entitlements";
const APP_GROUPS_KEY = "com.apple.security.application-groups";
const APP_INFO_PLIST = "ios/HelloWorld/Info.plist";
const PBXPROJ = "ios/HelloWorld.xcodeproj/project.pbxproj";
const LEGACY_KEY = "MaestraLegacyAppGroup";
const SDK_URL = "https://github.com/maestra-io/ios-sdk.git";

function parsePlist(contents: string): Record<string, any> {
    return plist.parse(contents) as Record<string, any>;
}

describe("iOS, with expo-notifications and native permission request", () => {
    let result: Awaited<ReturnType<typeof prebuild>>;

    beforeAll(async () => {
        jest.spyOn(console, "log").mockImplementation(() => undefined);
        jest.spyOn(console, "warn").mockImplementation(() => undefined);
        result = await prebuild(
            { iosMode: "production", usedExpoNotification: true, nativeRequestPermission: true, iosDevTeam: "TEAM123" },
            ["ios"]
        );
    });

    test("Info.plist declares the background modes and Maestra BG task ids", () => {
        const info = parsePlist(result.read("ios/HelloWorld/Info.plist"));
        expect(info.UIBackgroundModes).toEqual(expect.arrayContaining(["remote-notification", "processing", "fetch"]));
        expect(info.BGTaskSchedulerPermittedIdentifiers).toEqual([
            `io.maestra.${BUNDLE_ID}.GDAppRefresh`,
            `io.maestra.${BUNDLE_ID}.GDAppProcessing`,
            `io.maestra.${BUNDLE_ID}.DBCleanAppProcessing`,
        ]);
    });

    test("app entitlements carry aps-environment and only the new App Group", () => {
        const entitlements = parsePlist(result.read(APP_ENTITLEMENTS));
        expect(entitlements["aps-environment"]).toBe("production");
        expect(entitlements[APP_GROUPS_KEY]).toEqual([NEW_GROUP]);
    });

    test("no Info.plist gets MaestraLegacyAppGroup without iosLegacyAppGroup", () => {
        for (const file of [APP_INFO_PLIST, `ios/${NSE}/Info.plist`, `ios/${NCE}/Info.plist`]) {
            expect(parsePlist(result.read(file))[LEGACY_KEY]).toBeUndefined();
        }
    });

    test("AppDelegate imports Maestra and configures it with launch options", () => {
        const appDelegate = result.read("ios/HelloWorld/AppDelegate.swift");
        expect(appDelegate).toMatch(/^import Maestra$/m);
        expect(appDelegate).toMatch(/^import MaestraSdk$/m);
        expect(appDelegate).toContain("class AppDelegate: ExpoAppDelegate , UNUserNotificationCenterDelegate");
        expect(appDelegate).toContain("UNUserNotificationCenter.current().delegate = NotificationCenterManager.shared");
        expect(appDelegate).toContain("NotificationCenterManager.shared.addDelegate(self)");
        expect(appDelegate).toContain("MaestraApp.configure(launchOptions: launchOptions)");
        expect(appDelegate).toContain("onRequestPushNotifications()");
        expect(appDelegate).toContain("Maestra.shared.notificationsRequestAuthorization(granted: granted)");
        expect(appDelegate).toContain("extension AppDelegate: NotificationDelegate");
        expect(appDelegate).toContain("Maestra.shared.isMaestraPush(");
    });

    test("AppDelegate tracks universal links in the template's continue override", () => {
        const appDelegate = result.read("ios/HelloWorld/AppDelegate.swift");
        expect(appDelegate).toContain(
            "restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void\n  ) -> Bool {\n    Maestra.shared.track(.universalLink(userActivity))\n"
        );
        expect(appDelegate.match(/continue userActivity: NSUserActivity/g)).toHaveLength(1);
    });

    test("Podfile gets no Maestra pods and no extension targets", () => {
        const podfile = result.read("ios/Podfile");
        expect(podfile).not.toMatch(/pod 'Maestra/);
        for (const target of [NSE, NCE]) {
            expect(podfile).not.toContain(`target '${target}'`);
        }
    });

    test("Xcode project references the iOS SDK package and links one product per extension", () => {
        const project = IOSConfig.XcodeUtils.getPbxproj(result.root);
        const objects = project.hash.project.objects;
        const packages = entriesOf(objects.XCRemoteSwiftPackageReference);
        expect(packages).toHaveLength(1);
        const [packageUuid, pkg] = packages[0];
        expect(pkg.repositoryURL).toBe(`"${SDK_URL}"`);
        expect(pkg.requirement).toEqual({ kind: "upToNextMajorVersion", minimumVersion: "4.0.0" });

        const rootProject = entriesOf(objects.PBXProject)[0][1];
        expect(rootProject.packageReferences.map((r: any) => r.value)).toEqual([packageUuid]);

        expect(linkedProducts(objects, NSE)).toEqual(["MaestraNotificationsService"]);
        expect(linkedProducts(objects, NCE)).toEqual(["MaestraNotificationsContent"]);
        expect(linkedProducts(objects, "HelloWorld")).toEqual([]);
        for (const [, dependency] of entriesOf(objects.XCSwiftPackageProductDependency)) {
            expect(dependency.package).toBe(packageUuid);
        }
    });

    test("extension sources delegate to MaestraNotificationService", () => {
        const nse = result.read(`ios/${NSE}/NotificationService.swift`);
        expect(nse).toContain("import MaestraNotifications");
        expect(nse).toContain("lazy var maestraService = MaestraNotificationService()");
        const nce = result.read(`ios/${NCE}/NotificationViewController.swift`);
        expect(nce).toContain("import MaestraNotifications");
        expect(nce).toContain("lazy var maestraService = MaestraNotificationService()");
    });

    test("extension Info.plists use Maestra names and the Maestra notification category", () => {
        const nseInfo = parsePlist(result.read(`ios/${NSE}/Info.plist`));
        expect(nseInfo.CFBundleDisplayName).toBe(NSE);
        const nceInfo = parsePlist(result.read(`ios/${NCE}/Info.plist`));
        expect(nceInfo.CFBundleDisplayName).toBe(NCE);
        expect(nceInfo.NSExtension.NSExtensionAttributes.UNNotificationExtensionCategory).toBe("MaestraCategoryIdentifier");
    });

    test("extension entitlements list only the new App Group", () => {
        for (const target of [NSE, NCE]) {
            const entitlements = parsePlist(result.read(`ios/${target}/${target}.entitlements`));
            expect(entitlements[APP_GROUPS_KEY]).toEqual([NEW_GROUP]);
        }
    });

    test("Xcode project gets both extension targets with Maestra bundle ids", () => {
        const project = IOSConfig.XcodeUtils.getPbxproj(result.root);
        const targets = Object.values(project.pbxNativeTargetSection()).filter((t: any) => typeof t === "object") as any[];
        const names = targets.map((t) => String(t.name).replace(/"/g, ""));
        expect(names).toEqual(expect.arrayContaining(["HelloWorld", NSE, NCE]));

        const settings = Object.values(project.pbxXCBuildConfigurationSection())
            .filter((c: any) => typeof c === "object" && c.buildSettings)
            .map((c: any) => c.buildSettings);
        for (const target of [NSE, NCE]) {
            const targetSettings = settings.filter((s) => s.PRODUCT_NAME === target);
            expect(targetSettings.length).toBeGreaterThan(0);
            for (const s of targetSettings) {
                expect(s.PRODUCT_BUNDLE_IDENTIFIER).toBe(`${BUNDLE_ID}.${target}`);
                expect(s.CODE_SIGN_ENTITLEMENTS).toBe(`${target}/${target}.entitlements`);
                expect(s.INFOPLIST_FILE).toBe(`${target}/Info.plist`);
                expect(s.DEVELOPMENT_TEAM).toBe("TEAM123");
            }
        }
    });

    test("EAS credentials describe both extensions with the App Group", () => {
        const extra = result.config.extra as any;
        const appExtensions = extra.eas.build.experimental.ios.appExtensions;
        expect(appExtensions).toEqual([
            { targetName: NSE, bundleIdentifier: `${BUNDLE_ID}.${NSE}`, entitlements: { [APP_GROUPS_KEY]: [NEW_GROUP] } },
            { targetName: NCE, bundleIdentifier: `${BUNDLE_ID}.${NCE}`, entitlements: { [APP_GROUPS_KEY]: [NEW_GROUP] } },
        ]);
        expect(extra.eas.ios.targets).toEqual({
            [NSE]: { bundleIdentifier: `${BUNDLE_ID}.${NSE}` },
            [NCE]: { bundleIdentifier: `${BUNDLE_ID}.${NCE}` },
        });
    });
});

function entriesOf(section: Record<string, any> | undefined): [string, any][] {
    return Object.entries(section ?? {}).filter(([key, value]) => !key.endsWith("_comment") && typeof value === "object");
}

// Product names a target links through its Frameworks phase; each must also be a package product dependency.
function linkedProducts(objects: Record<string, any>, targetName: string): string[] {
    const target = entriesOf(objects.PBXNativeTarget).find(([, t]) => String(t.name).replace(/"/g, "") === targetName)?.[1];
    const dependencyIds: string[] = (target.packageProductDependencies ?? []).map((r: any) => r.value);
    const frameworksPhase = target.buildPhases
        .map((r: any) => objects.PBXFrameworksBuildPhase[r.value])
        .find((phase: any) => phase !== undefined);
    const linked = frameworksPhase.files
        .map((r: any) => objects.PBXBuildFile[r.value].productRef)
        .filter((ref: string | undefined) => ref !== undefined);
    expect([...linked].sort()).toEqual([...dependencyIds].sort());
    return linked.map((ref: string) => objects.XCSwiftPackageProductDependency[ref].productName);
}

describe("iOS Swift package wiring", () => {
    test("a second prebuild over the same project leaves the Xcode project unchanged", async () => {
        const first = await prebuild({}, ["ios"]);
        const pbxproj = first.read(PBXPROJ);
        const second = await runMods(first.root, {}, ["ios"]);
        expect(second.read(PBXPROJ)).toBe(pbxproj);
        expect(pbxproj.match(/isa = XCRemoteSwiftPackageReference;/g)).toHaveLength(1);
        expect(pbxproj.match(/isa = XCSwiftPackageProductDependency;/g)).toHaveLength(2);
    });

    test("reuses a package reference with the same repository under another spelling", async () => {
        const result = await prebuild({}, ["ios"]);
        const project = IOSConfig.XcodeUtils.getPbxproj(result.root);
        const objects = project.hash.project.objects;
        const [oldUuid, pkg] = entriesOf(objects.XCRemoteSwiftPackageReference)[0];
        pkg.repositoryURL = '"https://github.com/Maestra-io/ios-sdk/"';
        objects.PBXProject[entriesOf(objects.PBXProject)[0][0]].packageReferences = [{ value: oldUuid }];
        for (const [, target] of entriesOf(objects.PBXNativeTarget)) {
            delete target.packageProductDependencies;
        }

        linkMaestraPackageProducts(project, [{ targetName: NSE, productName: "MaestraNotificationsService" }]);
        linkMaestraPackageProducts(project, [{ targetName: NSE, productName: "MaestraNotificationsService" }]);

        expect(entriesOf(objects.XCRemoteSwiftPackageReference).map(([uuid]) => uuid)).toEqual([oldUuid]);
        const nse = entriesOf(objects.PBXNativeTarget).find(([, t]) => String(t.name).replace(/"/g, "") === NSE)?.[1];
        expect(nse.packageProductDependencies).toHaveLength(1);
        expect(objects.XCSwiftPackageProductDependency[nse.packageProductDependencies[0].value].package).toBe(oldUuid);
    });

    test("removes the pods plugin 2.x put into the Podfile", () => {
        const fixturePodfile = fs.readFileSync(path.join(__dirname, "fixtures", "expo-template-55", "ios", "Podfile"), "utf8");
        const extensionTarget = (name: string) =>
            `target '${name}' do\n  use_frameworks! :linkage => podfile_properties['ios.useFrameworks'].to_sym if podfile_properties['ios.useFrameworks']\n  pod 'MaestraNotifications'\nend\n\n`;
        const legacy = fixturePodfile
            .replace(/^target 'HelloWorld' do\n/m, `${extensionTarget(NSE)}${extensionTarget(NCE)}target 'HelloWorld' do\n`)
            .replace(/^( {2}use_expo_modules!\n)/m, "$1    pod 'Maestra'\n");
        expect(legacy).not.toBe(fixturePodfile);
        expect(removeLegacyMaestraPods(legacy)).toBe(fixturePodfile);
        expect(removeLegacyMaestraPods(fixturePodfile)).toBe(fixturePodfile);
    });

    test("leaves an extension target block someone edited in the Podfile", () => {
        const edited = `target '${NSE}' do\n  pod 'CustomDependency'\n  pod 'MaestraNotifications'\nend\n\n`;
        expect(removeLegacyMaestraPods(edited)).toBe(edited);
    });

    test("links the product to a target matched by its product name", async () => {
        const result = await prebuild({}, ["ios"]);
        const project = IOSConfig.XcodeUtils.getPbxproj(result.root);
        const objects = project.hash.project.objects;
        const [, nse] = entriesOf(objects.PBXNativeTarget).find(([, t]) => String(t.name).replace(/"/g, "") === NSE) ?? [];
        nse.name = "PushService";
        delete nse.packageProductDependencies;

        linkMaestraPackageProducts(project, [{ targetName: NSE, productName: "MaestraNotificationsService" }]);

        expect(nse.packageProductDependencies).toHaveLength(1);
    });
});

describe("iOS, plain UNUserNotificationCenter setup", () => {
    test("AppDelegate sets itself as the notification delegate and calls MaestraApp.configure()", async () => {
        const result = await prebuild({ iosMode: "development" }, ["ios"]);
        const appDelegate = result.read("ios/HelloWorld/AppDelegate.swift");
        expect(appDelegate).toContain("UNUserNotificationCenter.current().delegate = self");
        expect(appDelegate).toContain("MaestraApp.configure()");
        expect(appDelegate).not.toContain("NotificationDelegate {");
        expect(appDelegate).not.toContain("onRequestPushNotifications");
        expect(parsePlist(result.read(APP_ENTITLEMENTS))["aps-environment"]).toBe("development");
    });
});

describe("iOS App Group options", () => {
    test("iosLegacyAppGroup adds the group to all entitlements and MaestraLegacyAppGroup to all Info.plists", async () => {
        const result = await prebuild({ iosLegacyAppGroup: LEGACY_GROUP }, ["ios"]);
        expect(parsePlist(result.read(APP_ENTITLEMENTS))[APP_GROUPS_KEY]).toEqual([NEW_GROUP, LEGACY_GROUP]);
        expect(parsePlist(result.read(APP_INFO_PLIST))[LEGACY_KEY]).toBe(LEGACY_GROUP);
        for (const target of [NSE, NCE]) {
            expect(parsePlist(result.read(`ios/${target}/${target}.entitlements`))[APP_GROUPS_KEY]).toEqual([NEW_GROUP, LEGACY_GROUP]);
            const info = parsePlist(result.read(`ios/${target}/Info.plist`));
            expect(info[LEGACY_KEY]).toBe(LEGACY_GROUP);
            expect(info.NSExtension).toBeDefined();
        }
        const appExtensions = (result.config.extra as any).eas.build.experimental.ios.appExtensions;
        for (const ext of appExtensions) {
            expect(ext.entitlements[APP_GROUPS_KEY]).toEqual([NEW_GROUP, LEGACY_GROUP]);
        }
    });

    test("removing iosLegacyAppGroup drops MaestraLegacyAppGroup from the app Info.plist on the next prebuild", async () => {
        const first = await prebuild({ iosLegacyAppGroup: LEGACY_GROUP }, ["ios"]);
        expect(parsePlist(first.read(APP_INFO_PLIST))[LEGACY_KEY]).toBe(LEGACY_GROUP);
        const second = await runMods(first.root, {}, ["ios"]);
        expect(parsePlist(second.read(APP_INFO_PLIST))[LEGACY_KEY]).toBeUndefined();
    });

    test("a custom iosAppGroupId replaces the derived groups", async () => {
        const result = await prebuild({ iosAppGroupId: "group.com.example.shared" }, ["ios"]);
        expect(parsePlist(result.read(APP_ENTITLEMENTS))[APP_GROUPS_KEY]).toEqual(["group.com.example.shared"]);
        for (const target of [NSE, NCE]) {
            expect(parsePlist(result.read(`ios/${target}/${target}.entitlements`))[APP_GROUPS_KEY]).toEqual([
                "group.com.example.shared",
            ]);
        }
    });
});

describe("iOS universal link tracking in AppDelegate", () => {
    silenceConsole();

    const TRACK = "Maestra.shared.track(.universalLink(";

    function appDelegateWith(members: string): string {
        return `import Expo

@main
class AppDelegate: ExpoAppDelegate {
  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
${members}}
`;
    }

    function countOf(contents: string, needle: string): number {
        return contents.split(needle).length - 1;
    }

    test("adds a continue override that tracks the link when the AppDelegate has none", () => {
        const result = applySwiftModifications(appDelegateWith(""), false, false);
        expect(result).toContain("continue userActivity: NSUserActivity,");
        expect(result).toContain(`${TRACK}userActivity))\n    return super.application(application, continue: userActivity, restorationHandler: restorationHandler)`);
        expect(result.trimEnd().endsWith("}")).toBe(true);
        expect(result.indexOf(TRACK)).toBeLessThan(result.lastIndexOf("}"));
    });

    test("uses the parameter names an existing override declares", () => {
        const result = applySwiftModifications(
            appDelegateWith(`
  override func application(_: UIApplication, continue activity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
    return true
  }
`),
            false,
            false
        );
        expect(result).toContain(`${TRACK}activity))`);
        expect(countOf(result, "continue activity:")).toBe(1);
        expect(countOf(result, "continue userActivity:")).toBe(0);
    });

    test("accepts module-qualified UIApplication and NSUserActivity", () => {
        const result = applySwiftModifications(
            appDelegateWith(`
  override func application(_ app: UIKit.UIApplication, continue userActivity: Foundation.NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
    return true
  }
`),
            false,
            false
        );
        expect(countOf(result, TRACK)).toBe(1);
        expect(countOf(result, "continue userActivity:")).toBe(1);
    });

    test.each([
        ["TrackVisitType", "Maestra.shared.track(.universalLink(userActivity))"],
        ["TrackVisitData", "let data = TrackVisitData()\n    data.universalLink = userActivity\n    Maestra.shared.track(data: data)"],
    ])("leaves an override that already tracks links via %s alone", (_, tracking) => {
        const source = appDelegateWith(`
  override func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
    ${tracking}
    return true
  }
`);
        const result = applySwiftModifications(source, false, false);
        expect(countOf(result, ".universalLink")).toBe(1);
        expect(countOf(result, "continue userActivity:")).toBe(1);
    });

    test("warns and leaves an override it cannot parse instead of adding a second one", () => {
        const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const result = applySwiftModifications(
            appDelegateWith(`
  override func application(_ application: App, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
    return true
  }
`),
            false,
            false
        );
        expect(result).not.toContain(TRACK);
        expect(countOf(result, "continue userActivity:")).toBe(1);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining("application(_:continue:restorationHandler:)"));
    });

    test("warns and leaves an override whose activity parameter is unnamed", () => {
        const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const source = appDelegateWith(`
  override func application(_ application: UIApplication, continue _: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
    return true
  }
`);
        const result = applySwiftModifications(source, false, false);
        expect(result).not.toContain(TRACK);
        expect(countOf(result, "continue _:")).toBe(1);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining("Maestra.shared.track(.universalLink(userActivity))"));
    });

    test.each([
        ["no comment", ""],
        ["a comment mentioning return", " // return result"],
    ])("warns and leaves a single-expression override with an implicit return and %s", (_, comment) => {
        const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
        const source = appDelegateWith(`
  override func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
    super.application(application, continue: userActivity, restorationHandler: restorationHandler)${comment}
  }
`);
        const result = applySwiftModifications(source, false, false);
        expect(result).not.toContain(TRACK);
        expect(countOf(result, "continue userActivity:")).toBe(1);
        expect(warn).toHaveBeenCalledWith(expect.stringContaining("Maestra.shared.track(.universalLink(userActivity))"));
    });

    test.each([
        ["line", "// Maestra.shared.track(.universalLink(userActivity))"],
        ["block", "/* Maestra.shared.track(.universalLink(userActivity)) */"],
    ])("tracks links when the only existing call is in a %s comment", (_, comment) => {
        const source = appDelegateWith(`
  override func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
    ${comment}
    return true
  }
`);
        const result = applySwiftModifications(source, false, false);
        expect(countOf(result, TRACK)).toBe(2);
        expect(result).toContain(`{\n    ${TRACK}userActivity))\n`);
    });

    test("is idempotent", () => {
        const once = applySwiftModifications(appDelegateWith(""), false, false);
        expect(countOf(applySwiftModifications(once, false, false), TRACK)).toBe(1);
    });
});
