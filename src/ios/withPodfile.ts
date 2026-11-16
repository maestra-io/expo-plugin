import { ConfigPlugin, withDangerousMod } from "@expo/config-plugins";
import type { MaestraPluginProps } from "../maestraTypes";
import * as fs from "fs";
import * as path from "path";
import { POD_MAESTRA_LINE, POD_MAESTRA_LOGGER_LINE, POD_MAESTRA_COMMON_LINE, POD_MAESTRA_NOTIFICATIONS_LINE, PODFILE_ANCHOR_PREPARE_RN, IOS_TARGET_NSE_NAME, IOS_TARGET_NCE_NAME } from "../helpers/iosConstants";

type PodfileContent = string;

const TARGET_REGEX = /^target\s+'[^']+'\s+do\s*\n/m;
const USE_EXPO_MODULES_REGEX = /^\s*use_expo_modules!\s*$/m;
const USE_FRAMEWORKS_LINE = "  use_frameworks! :linkage => podfile_properties['ios.useFrameworks'].to_sym if podfile_properties['ios.useFrameworks']";

const withMaestraPodfile: ConfigPlugin<MaestraPluginProps> = (config, props = {}) => {
    return withDangerousMod(config, [
        "ios",
        async (c) => {
            const podfilePath = path.join(c.modRequest.platformProjectRoot, "Podfile");
            if (!fs.existsSync(podfilePath)) return c;
            
            const source = fs.readFileSync(podfilePath, "utf8");
            const updated = applyPodfileTransformations(source, props);
            
            if (updated !== source) {
                fs.writeFileSync(podfilePath, updated, "utf8");
            }
            return c;
        },
    ]);
};

export default withMaestraPodfile;

function applyPodfileTransformations(podfile: PodfileContent, props: MaestraPluginProps): PodfileContent {
    const transformations = [
        insertMaestraNotificationsTarget,
        insertMaestraContentTarget,
        insertMaestraPods,
    ];

    return transformations.reduce((content, transform) => transform(content), podfile);
}

function insertTargetIfMissing(
    podfile: PodfileContent,
    targetName: string,
    podLine: string,
    logMessage: string
): PodfileContent {
    const targetHeader = `target '${targetName}' do`;
    if (podfile.includes(targetHeader)) {
        return podfile;
    }

    const headerMatch = podfile.match(TARGET_REGEX);
    if (!headerMatch) {
        return podfile;
    }
    
    const headerIdx = podfile.search(TARGET_REGEX);
    if (headerIdx === -1) {
        return podfile;
    }

    const insertion = `target '${targetName}' do\n${USE_FRAMEWORKS_LINE}\n  ${podLine}\nend\n\n`;
    return podfile.slice(0, headerIdx) + insertion + podfile.slice(headerIdx);
}

function insertMaestraPods(podfile: PodfileContent): PodfileContent {
    if (podfile.includes(POD_MAESTRA_LINE)) {
        return podfile;
    }

    const prepareIndex = podfile.indexOf(PODFILE_ANCHOR_PREPARE_RN);
    if (prepareIndex === -1) {
        return podfile;
    }

    const afterPrepare = podfile.slice(prepareIndex);
    const targetMatch = afterPrepare.match(TARGET_REGEX);
    if (!targetMatch) {
        return podfile;
    }
    
    const targetIdx = prepareIndex + afterPrepare.search(TARGET_REGEX);
    const targetLineEnd = targetIdx + targetMatch[0].length;

    return insertPodsAfterTarget(podfile, targetLineEnd);
}

function insertPodsAfterTarget(podfile: PodfileContent, targetLineEnd: number): PodfileContent {
    const maestraPodsBlock = [
        POD_MAESTRA_LINE
    ].map(line => `    ${line}`).join('\n') + '\n';

    const targetBlock = podfile.slice(targetLineEnd);
    const useExpoMatch = targetBlock.match(USE_EXPO_MODULES_REGEX);
    
    if (useExpoMatch) {
        const useExpoIdx = targetLineEnd + targetBlock.search(USE_EXPO_MODULES_REGEX);
        const useExpoLineEnd = podfile.indexOf("\n", useExpoIdx) + 1;
        return podfile.slice(0, useExpoLineEnd) + maestraPodsBlock + podfile.slice(useExpoLineEnd);
    }
    
    const insertion = `  use_expo_modules!\n${maestraPodsBlock}`;
    return podfile.slice(0, targetLineEnd) + insertion + podfile.slice(targetLineEnd);
}

function insertMaestraNotificationsTarget(podfile: PodfileContent): PodfileContent {
    return insertTargetIfMissing(
        podfile,
        IOS_TARGET_NSE_NAME,
        POD_MAESTRA_NOTIFICATIONS_LINE,
        "add NSE target to Podfile as separate target"
    );
}

function insertMaestraContentTarget(podfile: PodfileContent): PodfileContent {
    return insertTargetIfMissing(
        podfile,
        IOS_TARGET_NCE_NAME,
        POD_MAESTRA_NOTIFICATIONS_LINE,
        "add NCE target to Podfile as separate target"
    );
}



