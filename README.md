# Maestra SDK for React Native Expo

The Maestra SDK allows developers to integrate mobile push notifications, in-app messages, and client events into your React Native Expo projects.

## Getting Started

These instructions will help you integrate the Maestra SDK into your React Native Expo app.

See the [React Native Expo integration guide](https://developers.maestra.io/docs/2133) for the full setup.

## Installation

Coming soon: version 2.0.0 of `maestra-expo-plugin` is not published to npm yet.

## Example app

`examples/MaestraExpoExample` is a sample app. It uses the plugin from this repository (`link:../..`), so run `yarn install && yarn build` in the repository root first. The React Native SDK comes from npm as `maestra-sdk` `^3.0.0`; the example installs once `maestra-sdk` 3.0.0 is published. Before you build it, set your own values:

- `endpointId` in `src/screens/HomeScreen.tsx`: replace the `YourProject.IosExpo` and `YourProject.AndroidExpo` placeholders with the iOS and Android endpoints of your Maestra project.
- `ios.bundleIdentifier` and `android.package` in `app.json` (`io.maestra.example.expo`): use your own application identifiers. Put a `google-services.json` that matches the Android package into `credentials/`.
- EAS project: run `eas init` to link the app to your Expo account. It writes `extra.eas.projectId` to `app.json`, which the app needs to get a push token.
- Apple team: set `ios.appleTeamId` in `app.json` (or the plugin's `iosDevTeam` option) to your Apple Developer team ID.
