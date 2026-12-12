# ShelfChef — mobile app

The app is an [Expo](https://docs.expo.dev) (SDK 58, React Native 0.88, React 19.3) project using
[Continuous Native Generation](https://docs.expo.dev/workflow/continuous-native-generation/).
The `android/` and `ios/` folders are **not** committed: they are generated from `app.json`
and the config plugins in `plugins/` whenever you build. Change native settings
(identifiers, permissions, icons, orientation, …) in `app.json`, never in generated files.

Day-to-day work happens in a **development build** (`expo-dev-client`). All native libraries
come from the Expo SDK, so the app also runs in Expo Go, which is the quickest way to try it on
an iPhone without macOS (see [Expo Go](#expo-go)).

## Prerequisites

- Node.js 22.13 or newer in the 22.x line, 24.3+ in the 24.x line, or 26+ (required by Metro)
- Android: Android Studio with an SDK, an emulator or a device with USB debugging, and JDK 17
- iOS (macOS only): Xcode and CocoaPods

## Install

From the repository root:

```sh
npm ci
npm --prefix src ci
```

## Run on Android

```sh
cd src
npm run android        # npx expo run:android
```

The first run generates `android/`, builds and installs the development build, and starts
Metro. Later, when only JavaScript changed, it is enough to start Metro and open the
installed app:

```sh
npm start              # npx expo start --dev-client
```

Rebuild with `npm run android` after adding or updating a library with native code.

Once `android/` exists, `npm run android` reuses it and does **not** pick up every change
to `app.json` or `plugins/`. After changing either of them, regenerate the native project
before rebuilding:

```sh
npx expo prebuild --clean --platform android
npm run android
```

## Run on iOS

```sh
cd src
npm run ios            # npx expo run:ios
```

iOS is configured in `app.json` but has not been verified yet.

## Expo Go

```sh
cd src
npx expo start --go
```

With `expo-dev-client` installed, `expo start` targets the development build, so `--go` is needed
to open the project in Expo Go.

Expo Go ships its own native code and configuration, so none of the project's native settings
apply there: the config plugins in `plugins/` and the plugin options and permissions in `app.json`,
the `expo.autolinking` settings in `package.json`, and the local patch in `patches/` (an iOS guard
for a missing camera in `expo-image-picker`). Use Expo Go for quick checks of JavaScript and UI;
the development build is the reference for native behaviour such as permissions and the camera.

## Tests and checks

From the repository root:

```sh
npm test               # logic tests (tests/) and UI tests (src/__tests__, jest-expo preset)
```

From `src/`:

```sh
npm run lint
npm run typecheck          # tsc --noEmit
npx expo-doctor
npx expo install --check   # dependency versions match the Expo SDK
```

Add libraries with `npx expo install <package>` so that versions match the SDK.

`expo-image-picker` is pinned to an exact version because `patches/` holds a patch for it
(applied by `patch-package` on install). When upgrading the SDK, pin the new version, rename the
patch file to match it and check that `npm install` still applies it.
