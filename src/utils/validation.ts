import type { MaestraPluginProps } from "../maestraTypes";

const MAESTRA_PLUGIN_PROPS = [
  "androidPushProviders",
  "googleServicesFilePath",
  "androidChannelId",
  "androidChannelName",
  "androidChannelDescription",
  "androidLegacyDatabaseName",
  "smallIcon",
  "smallIconAccentColor",
  "nativeRequestPermission",
  "iosNseFilePath",
  "iosNceFilePath",
  "iosMode",
  "iosAppGroupId",
  "iosLegacyAppGroup",
  "iosDeploymentTarget",
  "iosDevTeam",
  "usedExpoNotification",
] as const;

const VALID_ANDROID_PROVIDERS = ["firebase"] as const;
const VALID_IOS_MODES = ["development", "production"] as const;
const LEGACY_APP_GROUP_REGEX = /^group\.[^\s,]+$/;
// A plain file name: no path separators, and not "." or "..". It goes into the manifest as a literal
// android:value, which Android parses as Integer/Float/Boolean when it looks like a number or true/false;
// getString() then returns null and the migration silently doesn't run. Hence no leading digit and no true/false.
const LEGACY_DATABASE_NAME_REGEX = /^[A-Za-z_][A-Za-z0-9._-]*$/;
const RESERVED_LEGACY_DATABASE_NAMES = ["true", "false"];

function validateStringProp(value: unknown, propName: string): void {
  if (value && typeof value !== "string") {
    throw new Error(`Maestra Expo Plugin: '${propName}' must be a string.`);
  }
}

function validateBooleanProp(value: unknown, propName: string): void {
  if (value === undefined || value === null) {
    return;
  }
  if (typeof value !== "boolean") {
    throw new Error(`Maestra Expo Plugin: '${propName}' must be a boolean.`);
  }
}

// The SDK reads this id from the MaestraLegacyAppGroup Info.plist key; a typo would silently skip the data migration.
function validateLegacyAppGroup(value: unknown): void {
  if (value === undefined) {
    return;
  }
  if (typeof value !== "string" || !LEGACY_APP_GROUP_REGEX.test(value)) {
    throw new Error(
      "Maestra Expo Plugin: 'iosLegacyAppGroup' must be the full id of the App Group the app used before, " +
      `starting with "group." (for example "group.com.example.app"). Got: ${JSON.stringify(value)}.`
    );
  }
}

// The SDK opens the database by this name; a typo would silently skip the data migration.
function validateLegacyDatabaseName(value: unknown): void {
  if (value === undefined) {
    return;
  }
  if (
    typeof value !== "string" ||
    !LEGACY_DATABASE_NAME_REGEX.test(value) ||
    RESERVED_LEGACY_DATABASE_NAMES.includes(value.toLowerCase())
  ) {
    throw new Error(
      "Maestra Expo Plugin: 'androidLegacyDatabaseName' must be the file name of the database the app used before, " +
      'starting with a letter or "_", followed by letters, digits, ".", "_" and "-", and not "true" or "false" ' +
      `(for example "mindbox_db"). Got: ${JSON.stringify(value)}.`
    );
  }
}

function validateAndroidPushProviders(providers: unknown): void {
  if (!providers) {
    return;
  }
  
  if (!Array.isArray(providers)) {
    throw new Error("Maestra Expo Plugin: 'androidPushProviders' must be an array.");
  }
  
  for (const provider of providers) {
    if (!VALID_ANDROID_PROVIDERS.includes(provider as any)) {
      throw new Error(
        `Maestra Expo Plugin: 'androidPushProviders' contains invalid provider "${provider}". ` +
        `Valid providers are: ${VALID_ANDROID_PROVIDERS.join(", ")}.`
      );
    }
  }
}

function validateIosMode(mode: unknown): void {
  if (!mode) {
    return;
  }
  
  if (!VALID_IOS_MODES.includes(mode as any)) {
    throw new Error(
      `Maestra Expo Plugin: 'iosMode' must be either "development" or "production". Got: "${mode}".`
    );
  }
}

function validateUnknownProps(props: MaestraPluginProps): void {
  const inputProps = Object.keys(props);
  
  for (const prop of inputProps) {
    if (!MAESTRA_PLUGIN_PROPS.includes(prop as any)) {
      throw new Error(
        `Maestra Expo Plugin: Unknown property "${prop}". ` +
        `Valid properties are: ${MAESTRA_PLUGIN_PROPS.join(", ")}.`
      );
    }
  }
}

export function validatePluginProps(props: MaestraPluginProps): void {
  validateAndroidPushProviders(props.androidPushProviders);
  validateIosMode(props.iosMode);
  
  validateStringProp(props.googleServicesFilePath, "googleServicesFilePath");
  validateStringProp(props.androidChannelId, "androidChannelId");
  validateStringProp(props.androidChannelName, "androidChannelName");
  validateStringProp(props.androidChannelDescription, "androidChannelDescription");
  validateLegacyDatabaseName(props.androidLegacyDatabaseName);
  validateStringProp(props.smallIcon, "smallIcon");
  validateStringProp(props.smallIconAccentColor, "smallIconAccentColor");
  validateBooleanProp(props.nativeRequestPermission, "nativeRequestPermission");
  validateBooleanProp(props.usedExpoNotification, "usedExpoNotification");
  validateStringProp(props.iosNseFilePath, "iosNseFilePath");
  validateStringProp(props.iosNceFilePath, "iosNceFilePath");
  validateStringProp(props.iosAppGroupId, "iosAppGroupId");
  validateLegacyAppGroup(props.iosLegacyAppGroup);
  validateStringProp(props.iosDeploymentTarget, "iosDeploymentTarget");
  validateStringProp(props.iosDevTeam, "iosDevTeam");
  
  validateUnknownProps(props);
}
