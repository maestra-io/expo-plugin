# Maestra SDK for React Native Expo

The Maestra SDK allows developers to integrate mobile push notifications, in-app messages, and client events into your React Native Expo projects.

## Getting Started

These instructions will help you integrate the Maestra SDK into your React Native Expo app.

See the [React Native Expo integration guide](https://developers.maestra.io/docs/2133) for the full setup.

## Installation

Coming soon: version 2.0.0 of `maestra-expo-plugin` is not published to npm yet.

## Example app

`examples/MaestraExpoExample` is a sample app. It uses the plugin from this repository (`link:../..`), so run `yarn install && yarn build` in the repository root first. The React Native SDK comes from npm as `maestra-sdk` `^3.0.0`; the example installs once `maestra-sdk` 3.0.0 is published. Before you build it, set your own values. Copy `example.config.example.json` to `example.config.json` in the example folder and fill it in. The file is git-ignored, and `app.config.js` applies it on top of `app.json`. Every key is optional; a missing key keeps the default:

- `iosEndpointId` and `androidEndpointId`: the iOS and Android endpoints of your Maestra project. `domain` is the API domain, `api.maestra.io` by default. Without these values the app uses the `YourProject.IosExpo` and `YourProject.AndroidExpo` placeholders.
- `iosBundleIdentifier` and `androidPackage`: your own application identifiers instead of `io.maestra.example.expo`. Put a `google-services.json` that matches the Android package into `credentials/`.
- `owner` and `easProjectId`: your Expo account and EAS project ID, which the app needs to get a push token. Create the project with `eas init` (or on expo.dev) and copy its ID here. Don't commit what `eas init` writes to `app.json`.

For the Apple team, set `ios.appleTeamId` in `app.json` (or the plugin's `iosDevTeam` option) to your Apple Developer team ID.
