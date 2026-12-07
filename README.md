# Maestra SDK for React Native Expo

The Maestra SDK allows developers to integrate mobile push notifications, in-app messages, and client events into your React Native Expo projects.

## Getting Started

These instructions will help you integrate the Maestra SDK into your React Native Expo app.

See the [React Native Expo integration guide](https://developers.maestra.io/docs/2133) for the full setup.

## Installation

Install the plugin together with the Maestra Platform React Native SDK:

```sh
npx expo install maestra-expo-plugin maestra-sdk
```

The plugin needs Expo SDK 58 or later (React Native 0.87+) and `maestra-sdk` 4.x; both are peer dependencies.

On iOS the Maestra Platform SDK 4 comes through Swift Package Manager only: `maestra-sdk` pulls it into the app, and the plugin adds the `https://github.com/maestra-io/ios-sdk.git` package to the Xcode project and links `MaestraNotificationsService` to the Notification Service Extension and `MaestraNotificationsContent` to the Notification Content Extension. Nothing Maestra-related goes into the `Podfile`. The iOS deployment target must be 15.0 or later.

Add the plugin to the `plugins` list in `app.json` (or `app.config.js`/`app.config.ts`):

```json
{
  "expo": {
    "plugins": [
      [
        "maestra-expo-plugin",
        {
          "androidPushProviders": ["firebase"],
          "googleServicesFilePath": "./google-services.json",
          "androidChannelId": "default",
          "androidChannelName": "Notifications",
          "smallIcon": "./assets/notification_icon.png",
          "smallIconAccentColor": "#5DA600",
          "iosMode": "production",
          "usedExpoNotification": true
        }
      ]
    ]
  }
}
```

Then generate the native projects with `npx expo prebuild` (or build with EAS).

### Options

Every option is optional. The plugin rejects unknown options and options of the wrong type.

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `androidPushProviders` | `"firebase"[]` | none | Android push providers. Set `["firebase"]` to add the Firebase Cloud Messaging starter and Gradle wiring; without it the plugin adds no Android push dependency. |
| `googleServicesFilePath` | `string` | none | Path to `google-services.json`, relative to the project root. It is copied into the Android project. |
| `androidChannelId` | `string` | none | ID of the default Android notification channel. |
| `androidChannelName` | `string` | none | Name of the default Android notification channel. |
| `androidChannelDescription` | `string` | none | Description of the default Android notification channel. |
| `androidLegacyDatabaseName` | `string` | none | Name of the database the app used before the SDK rename, for example `mindbox_db`. The plugin writes it to the `io.maestra.sdk.LEGACY_DATABASE_NAME` meta-data of the application in `AndroidManifest.xml`, so the Android SDK carries the stored data over. A file name only: it starts with a letter or `_`, followed by letters, digits, `.`, `_` and `-`, and is not `true` or `false` (Android would read such a manifest value as a number or boolean, not a string). Leave it unset for apps that never shipped the pre-rename SDK. |
| `smallIcon` | `string` | none | Path to the Android notification icon (`.png` or `.xml`), relative to the project root. |
| `smallIconAccentColor` | `string` | none | Accent color of the Android notification icon, for example `#5DA600`. |
| `iosMode` | `"development" \| "production"` | `"development"` | APNs environment written to the `aps-environment` entitlement. |
| `iosDevTeam` | `string` | none | Apple Developer team ID for the notification extensions. `ios.appleTeamId` takes precedence when set. |
| `iosDeploymentTarget` | `string` | app target, then `15.1` | iOS deployment target of the notification extensions. |
| `iosNseFilePath` | `string` | bundled `NotificationService.swift` | Path to your own Notification Service Extension source. |
| `iosNceFilePath` | `string` | bundled `NotificationViewController.swift` | Path to your own Notification Content Extension source. |
| `iosAppGroupId` | `string` | `group.io.maestra.<bundleId>` | App Group shared by the app and its extensions. |
| `iosLegacyAppGroup` | `string` | none | Full id of the App Group the app used before the SDK rename, for example `group.cloud.Mindbox.<bundleId>`. The plugin adds it to the App Groups of the app and both extensions and writes it to the `MaestraLegacyAppGroup` Info.plist key of all three, so the iOS SDK carries the stored data over. Must start with `group.`. Leave it unset for apps that never shipped the pre-rename SDK. |
| `nativeRequestPermission` | `boolean` | `false` | Requests the iOS push permission natively from `AppDelegate` on launch. |
| `usedExpoNotification` | `boolean` | `false` | Set to `true` when the app also uses `expo-notifications`: the plugin then routes notifications through Expo's delegate on iOS and through an Expo-compatible messaging service on Android. |

## Upgrading

From plugin 2.x: update to `maestra-sdk` 4.x and Expo SDK 58 or later, then run `npx expo prebuild --clean`. Without `--clean` the plugin also removes the Maestra pods 2.x put into the `Podfile`. If you set `iosLegacyAppGroup: false`, remove it; if you relied on the old default, set `iosLegacyAppGroup` to that group (see below).

From an app that shipped the pre-rename SDK: set `iosLegacyAppGroup` to the App Group that app used and `androidLegacyDatabaseName` to the database it used (`mindbox_db` for the previous SDK), so on-device data moves over on both platforms. The plugin writes both on every prebuild, so they survive `npx expo prebuild --clean`. `androidLegacyDatabaseName` replaces any `io.maestra.sdk.LEGACY_DATABASE_NAME` meta-data you added to `AndroidManifest.xml` by hand or with your own config plugin and makes it unnecessary.

## Example app

`examples/MaestraExpoExample` is a sample app. It uses the plugin from this repository (`link:../..`), so run `yarn install && yarn build` in the repository root first. The React Native SDK comes from npm as `maestra-sdk` `^4.0.0`. Before you build it, set your own values. Copy `example.config.example.json` to `example.config.json` in the example folder and fill it in. The file is git-ignored, and `app.config.js` applies it on top of `app.json`. Every key is optional; a missing key keeps the default:

- `iosEndpointId` and `androidEndpointId`: the iOS and Android endpoints of your Maestra project. `domain` is the API domain, `api.maestra.io` by default. Without these values the app uses the `YourProject.IosExpo` and `YourProject.AndroidExpo` placeholders.
- `iosBundleIdentifier` and `androidPackage`: your own application identifiers instead of `io.maestra.example.expo`. Put a `google-services.json` that matches the Android package into `credentials/`.
- `owner` and `easProjectId`: your Expo account and EAS project ID, which the app needs to get a push token. Create the project with `eas init` (or on expo.dev) and copy its ID here. Don't commit what `eas init` writes to `app.json`.

For the Apple team, set `ios.appleTeamId` in `app.json` (or the plugin's `iosDevTeam` option) to your Apple Developer team ID.
