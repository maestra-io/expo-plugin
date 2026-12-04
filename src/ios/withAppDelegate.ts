import { ConfigPlugin, withAppDelegate } from "expo/config-plugins";
import type { MaestraPluginProps } from "../maestraTypes";
import { 
    IOS_IMPORT_RN_SDK, 
    IOS_IMPORT_MAESTRA, 
    IOS_IMPORT_EX_NOTIFICATIONS,
    IOS_LINE_SET_UN_CENTER_DELEGATE, 
    IOS_LINE_SET_EXPO_CENTER_DELEGATE,
    IOS_LINE_ADD_EXPO_NOTIFICATION_DELEGATE,
    IOS_LINE_CONFIGURE_MAESTRA_APP, 
    IOS_LINE_CONFIGURE_MAESTRA_APP_WITH_OPTIONS,
    IOS_LINE_CALL_REQUEST_PERMISSIONS, 
    IOS_METHOD_REQUEST_PERMISSIONS, 
    IOS_METHOD_REQUEST_PERMISSIONS_SIGNATURE,
    IOS_UN_USER_NOTIFICATION_CENTER_DELEGATE,
    IOS_EXTENSION_NOTIFICATION_DELEGATE_SIGNATURE,
    IOS_EXTENSION_NOTIFICATION_DELEGATE,
    iosLineTrackUniversalLink,
    IOS_METHOD_CONTINUE_USER_ACTIVITY
} from "../helpers/iosConstants";
import { logWarning } from "../utils/errorUtils";

const IMPORT_BLOCK_REGEX = /^(import\s+.*\n)+/;
const CLASS_DECLARATION_REGEX = /(public\s+)?class\s+AppDelegate\s*:\s*([^{\n]+)/;
const CLASS_BODY_REGEX = /(public\s+)?class\s+AppDelegate\b[^{]*\{/;
// `.universalLink(` is TrackVisitType, `.universalLink =` is TrackVisitData: either way the app already tracks links.
const UNIVERSAL_LINK_TRACKING_REGEX = /\.universalLink\s*[(=]/;
const CONTINUE_USER_ACTIVITY_METHOD_REGEX = /func\s+application\([^)]*\bcontinue\s+\w+\s*:/;
const CONTINUE_USER_ACTIVITY_REGEX = /func\s+application\(\s*_\s*\w*\s*:\s*(?:\w+\.)?UIApplication\s*,\s*continue\s+(\w+)\s*:\s*(?:\w+\.)?NSUserActivity\b/;
const DID_FINISH_LAUNCHING_REGEX = /(public\s+)?override\s+func\s+application\([\s\S]*?didFinishLaunchingWithOptions[\s\S]*?\)/;

function addImports(contents: string, useExpoNotifications: boolean): string {
    const match = contents.match(IMPORT_BLOCK_REGEX);
    const baseImports = `${IOS_IMPORT_RN_SDK}\n${IOS_IMPORT_MAESTRA}\n`;
    const extraExpo = useExpoNotifications ? `${IOS_IMPORT_EX_NOTIFICATIONS}\n` : "";
    const maestraImports = baseImports + extraExpo;
    if (match && match[0]) {
        const updated = contents.replace(IMPORT_BLOCK_REGEX, match[0] + maestraImports);
        return updated;
    }
    return maestraImports + contents;
}

function extendClassInheritance(contents: string): string {
    const match = contents.match(CLASS_DECLARATION_REGEX);
    if (!match) {
        return contents;
    }
    const currentInheritance = match[2];
    if (currentInheritance.includes(IOS_UN_USER_NOTIFICATION_CENTER_DELEGATE)) {
        return contents;
    }
    const updatedDeclaration = match[0].replace(
        match[2], 
        `${currentInheritance}, ${IOS_UN_USER_NOTIFICATION_CENTER_DELEGATE} `
    );
    return contents.replace(CLASS_DECLARATION_REGEX, updatedDeclaration);
}

function findMatchingClosingBrace(contents: string, openingBraceIndex: number): number {
    let depth = 1;
    for (let i = openingBraceIndex + 1; i < contents.length; i++) {
        const ch = contents[i];
        if (ch === "{") depth++;
        if (ch === "}") depth--;
        if (depth === 0) return i;
    }
    return -1;
}

function getAppDelegateBodyRange(contents: string): { bodyStart: number; bodyEnd: number } | null {
    const classMatch = contents.match(CLASS_BODY_REGEX);
    if (!classMatch) {
        return null;
    }
    const classStartIndex = contents.search(CLASS_BODY_REGEX);
    const classOpenBraceIndex = contents.indexOf("{", classStartIndex);
    if (classOpenBraceIndex === -1) {
        return null;
    }
    const classCloseBraceIndex = findMatchingClosingBrace(contents, classOpenBraceIndex);
    if (classCloseBraceIndex === -1) {
        return null;
    }
    return { bodyStart: classOpenBraceIndex + 1, bodyEnd: classCloseBraceIndex };
}

function getMethodBodyRange(contents: string, methodSignatureRegex: RegExp): { bodyStart: number; bodyEnd: number } | null {
    const signatureIndex = contents.search(methodSignatureRegex);
    if (signatureIndex === -1) return null;
    const openingBraceIndex = contents.indexOf("{", signatureIndex);
    if (openingBraceIndex === -1) return null;
    const closingBraceIndex = findMatchingClosingBrace(contents, openingBraceIndex);
    if (closingBraceIndex === -1) return null;
    return { bodyStart: openingBraceIndex + 1, bodyEnd: closingBraceIndex };
}

function findDidFinishLaunchingMethod(contents: string): { bodyStart: number; bodyEnd: number } | null {
    return getMethodBodyRange(contents, DID_FINISH_LAUNCHING_REGEX);
}

function addLineIfMissing(methodBody: string, lineToCheck: string, lineToAdd: string): string | null {
    if (methodBody.includes(lineToCheck.trim())) {
        return null;
    }
    return lineToAdd;
}

function ensureDidFinishLaunching(contents: string, nativeRequestPermission: boolean, useExpoNotifications: boolean): string {
    const range = findDidFinishLaunchingMethod(contents);
    if (!range) {
        return contents;
    }
    const { bodyStart, bodyEnd } = range;
    const methodBody = contents.slice(bodyStart, bodyEnd);
    const linesToInsert: string[] = [];
    if (useExpoNotifications) {
        const expoDelegate = addLineIfMissing(methodBody, IOS_LINE_SET_EXPO_CENTER_DELEGATE, '\n' + IOS_LINE_SET_EXPO_CENTER_DELEGATE);
        if (expoDelegate) linesToInsert.push(expoDelegate);
        const expoAddDelegate = addLineIfMissing(methodBody, IOS_LINE_ADD_EXPO_NOTIFICATION_DELEGATE, IOS_LINE_ADD_EXPO_NOTIFICATION_DELEGATE);
        if (expoAddDelegate) linesToInsert.push(expoAddDelegate);
    } else {
        const delegateLine = addLineIfMissing(methodBody, IOS_LINE_SET_UN_CENTER_DELEGATE, '\n' + IOS_LINE_SET_UN_CENTER_DELEGATE);
        if (delegateLine) linesToInsert.push(delegateLine);
    }

    const sdkLine = addLineIfMissing(
        methodBody, 
        useExpoNotifications ? IOS_LINE_CONFIGURE_MAESTRA_APP_WITH_OPTIONS : IOS_LINE_CONFIGURE_MAESTRA_APP, 
        useExpoNotifications ? IOS_LINE_CONFIGURE_MAESTRA_APP_WITH_OPTIONS : IOS_LINE_CONFIGURE_MAESTRA_APP
    );
    if (sdkLine) linesToInsert.push(sdkLine);
    if (nativeRequestPermission) {
        const permissionLine = addLineIfMissing(
            methodBody, 
            IOS_LINE_CALL_REQUEST_PERMISSIONS,
            IOS_LINE_CALL_REQUEST_PERMISSIONS
        );
        if (permissionLine) linesToInsert.push(permissionLine);
    }
    if (linesToInsert.length === 0) {
        return contents;
    }
    const updatedMethodBody = linesToInsert.join("") + methodBody;
    return contents.slice(0, bodyStart) + updatedMethodBody + contents.slice(bodyEnd);
}

function addMethodToClass(
    contents: string, 
    methodSignature: string, 
    methodToAdd: string
): string {
    const classRange = getAppDelegateBodyRange(contents);
    if (!classRange) {
        return contents;
    }
    const { bodyStart, bodyEnd } = classRange;
    const classBody = contents.slice(bodyStart, bodyEnd);
    if (classBody.includes(methodSignature)) {
        return contents;
    }
    return appendToClassBody(contents, methodToAdd);
}

function appendToClassBody(contents: string, methodToAdd: string): string {
    const classRange = getAppDelegateBodyRange(contents);
    if (!classRange) {
        return contents;
    }
    return contents.slice(0, classRange.bodyEnd) + `\n${methodToAdd}` + contents.slice(classRange.bodyEnd);
}

function ensureRequestPermissionMethod(contents: string): string {
    return addMethodToClass(
        contents,
        IOS_METHOD_REQUEST_PERMISSIONS_SIGNATURE,
        IOS_METHOD_REQUEST_PERMISSIONS
    );
}

const MANUAL_UNIVERSAL_LINK_TRACKING = "add Maestra.shared.track(.universalLink(userActivity)) to it by hand";
const SWIFT_COMMENT_REGEX = /\/\*[\s\S]*?\*\/|\/\/[^\n]*/g;
const RETURN_KEYWORD_REGEX = /\breturn\b/;

// Without scenes iOS calls application(_:continue:restorationHandler:) directly; with the Expo scene
// delegate (SDK 58+) ExpoAppSceneDelegate forwards cold-start activities and scene(_:continue:) to it.
function ensureUniversalLinkTracking(contents: string): string {
    // A commented-out call must not count as tracking.
    if (UNIVERSAL_LINK_TRACKING_REGEX.test(contents.replace(SWIFT_COMMENT_REGEX, ""))) {
        return contents;
    }
    const continueMatch = contents.match(CONTINUE_USER_ACTIVITY_REGEX);
    const range = getMethodBodyRange(contents, CONTINUE_USER_ACTIVITY_REGEX);
    if (continueMatch && range) {
        const activityName = continueMatch[1];
        if (activityName === "_") {
            logWarning(
                "withAppDelegate",
                `AppDelegate overrides application(_:continue:restorationHandler:) without naming the NSUserActivity parameter; name it and ${MANUAL_UNIVERSAL_LINK_TRACKING}`
            );
            return contents;
        }
        // Prepending a statement to a single-expression body would drop its implicit return.
        const body = contents.slice(range.bodyStart, range.bodyEnd).trim();
        if (body !== "" && !RETURN_KEYWORD_REGEX.test(body.replace(SWIFT_COMMENT_REGEX, ""))) {
            logWarning(
                "withAppDelegate",
                `AppDelegate overrides application(_:continue:restorationHandler:) with an implicit return; ${MANUAL_UNIVERSAL_LINK_TRACKING}`
            );
            return contents;
        }
        const trackLine = iosLineTrackUniversalLink(activityName);
        return contents.slice(0, range.bodyStart) + trackLine + contents.slice(range.bodyStart);
    }
    if (CONTINUE_USER_ACTIVITY_METHOD_REGEX.test(contents)) {
        logWarning(
            "withAppDelegate",
            `AppDelegate overrides application(_:continue:restorationHandler:) in a form the plugin cannot parse; ${MANUAL_UNIVERSAL_LINK_TRACKING}`
        );
        return contents;
    }
    return appendToClassBody(contents, IOS_METHOD_CONTINUE_USER_ACTIVITY);
}

function ensureExpoNotificationDelegateExtension(contents: string): string {
    if (contents.includes(IOS_EXTENSION_NOTIFICATION_DELEGATE_SIGNATURE)) {
        return contents;
    }
    return contents + IOS_EXTENSION_NOTIFICATION_DELEGATE;
}

const withMaestraAppDelegate: ConfigPlugin<MaestraPluginProps> = (config, props = {}) => {
    return withAppDelegate(config, (c) => {
        const language = c.modResults.language;
        if (language === "swift") {
            c.modResults.contents = applySwiftModifications(
                c.modResults.contents as string,
                Boolean(props.nativeRequestPermission),
                Boolean(props.usedExpoNotification)
            );
        } else if (language === "objc") {
            console.warn("Objective-C AppDelegate modification not yet supported");
        } else {
            console.warn(`Unsupported AppDelegate language: ${language}`);
        }
        return c;
    });
};

export function applySwiftModifications(contents: string, nativeRequestPermission: boolean, useExpoNotifications: boolean): string {
    let modified = contents;
    
    modified = addImports(modified, useExpoNotifications);
    modified = extendClassInheritance(modified);
    modified = ensureDidFinishLaunching(modified, nativeRequestPermission, useExpoNotifications);
    if (nativeRequestPermission) {
        modified = ensureRequestPermissionMethod(modified);
    }
    modified = ensureUniversalLinkTracking(modified);
    if (useExpoNotifications) {
        modified = ensureExpoNotificationDelegateExtension(modified);
    }
    return modified;
}

export default withMaestraAppDelegate;


