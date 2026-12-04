# Changelog

## [2.1.0] - 2026-12-04

### Changes
* iOS: the generated AppDelegate tracks universal links with `Maestra.shared.track(.universalLink(...))` in `application(_:continue:restorationHandler:)`, with or without the Expo SDK 58 scene delegate. An existing override gets the tracking line under its own parameter name; one that already tracks links (`.universalLink(` or `.universalLink =`) is left as is, and one the plugin cannot parse, with an unnamed `NSUserActivity` parameter or with an implicit return, is left as is with a warning.
* Android: with `usedExpoNotification`, the injected `com.google.firebase:firebase-messaging` dependency is pinned to 24.1.0 (the version Firebase BoM 33.7.0 in the Android SDK resolves), so AGP 9 / Expo SDK 58 release builds no longer fail on a versionless line. A `firebase-messaging` line the app already declares, with any version or none, is kept as is.

## [2.0.0] - 2026-12-01

### Changes
* Breaking: the npm package is renamed to `maestra-expo-plugin`; its exports and every native name it generates now use Maestra names.
* Breaking: Android supports Firebase Cloud Messaging only. The other Android push providers, their options and their Gradle, repository and manifest wiring are removed.
* Breaking: `expo` (55 or later) and `maestra-sdk` (3.x) are peer dependencies. The plugin imports `expo/config-plugins` and no longer depends on `@expo/config-plugins` directly.
* The iOS entitlements keep the previous App Group next to the new one (`iosLegacyAppGroup`, on by default) so on-device data survives the upgrade.

## [1.0.5] - 2026-05-20

### Changes
* Initial release of the Maestra SDK Expo plugin, based on version 1.0.5.
