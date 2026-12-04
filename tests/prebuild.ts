import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import { compileModsAsync } from "expo/config-plugins";
import type { ExpoConfig } from "@expo/config-types";
import withMaestra from "../src/withMaestra";
import type { MaestraPluginProps } from "../src/maestraTypes";

// Native projects of the Expo SDK 55 bare template (expo-template-bare-minimum@55.0.44),
// i.e. what `expo prebuild` starts from before it runs the config plugins.
const FIXTURE_DIR = path.join(__dirname, "fixtures", "expo-template-55");

export const BUNDLE_ID = "io.maestra.test.expo";
export const ANDROID_PACKAGE = "com.helloworld";

type Platform = "ios" | "android";

export type PrebuildResult = {
    root: string;
    config: ExpoConfig;
    read: (relativePath: string) => string;
    exists: (relativePath: string) => boolean;
};

function writeProjectInputs(root: string): void {
    fs.mkdirSync(path.join(root, "credentials"), { recursive: true });
    fs.writeFileSync(
        path.join(root, "credentials", "google-services.json"),
        JSON.stringify({ project_info: { project_id: "test" }, client: [] })
    );
    fs.mkdirSync(path.join(root, "assets"), { recursive: true });
    fs.writeFileSync(
        path.join(root, "assets", "notification_icon.xml"),
        '<vector xmlns:android="http://schemas.android.com/apk/res/android" />\n'
    );
}

export async function prebuild(props: MaestraPluginProps, platforms: Platform[] = ["ios", "android"]): Promise<PrebuildResult> {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "maestra-expo-plugin-"));
    fs.cpSync(FIXTURE_DIR, root, { recursive: true });
    writeProjectInputs(root);
    return runMods(root, props, platforms);
}

// Runs the plugin over the native projects already in `root`, like `expo prebuild` without --clean.
export async function runMods(root: string, props: MaestraPluginProps, platforms: Platform[]): Promise<PrebuildResult> {
    let config: ExpoConfig = {
        name: "HelloWorld",
        slug: "hello-world",
        ios: { bundleIdentifier: BUNDLE_ID },
        android: { package: ANDROID_PACKAGE },
    };
    config = withMaestra(config, props);
    config = await compileModsAsync(config, { projectRoot: root, platforms, assertMissingModProviders: false });

    return {
        root,
        config,
        read: (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8"),
        exists: (relativePath) => fs.existsSync(path.join(root, relativePath)),
    };
}

export function listFiles(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? listFiles(full) : [full];
    });
}

export function silenceConsole(): void {
    beforeEach(() => {
        jest.spyOn(console, "log").mockImplementation(() => undefined);
        jest.spyOn(console, "warn").mockImplementation(() => undefined);
    });
    afterEach(() => {
        jest.restoreAllMocks();
    });
}
