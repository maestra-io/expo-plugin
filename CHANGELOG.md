# Changelog

## [2.0.0] - Unreleased

### Changes
* Breaking: the npm package is renamed to `maestra-expo-plugin`; its exports and every native name it generates now use Maestra names.
* Breaking: Android supports Firebase Cloud Messaging only. The other Android push providers, their options and their Gradle, repository and manifest wiring are removed.
* The iOS entitlements keep the previous App Group next to the new one (`iosLegacyAppGroup`, on by default) so on-device data survives the upgrade.

## [1.0.5] - 2026-05-20

### Changes
* Initial release of the Maestra SDK Expo plugin, based on version 1.0.5.
