# Horde Lanes

A 3D lane shooter for mobile: steer your squad of troopers, pick the right gates to grow it,
shoot down barriers, break through hordes and defeat the boss at the end of each level.

Built with **Three.js** (rendering) + **Vite** (bundling) + **Capacitor** (native Android / iOS shell).

## How to play
- Drag left/right to steer. Troopers fire automatically.
- Blue gates (`+N`, `xN`) grow the squad, red ones (`-N`, `÷N`) shrink it.
- Lane sections: each lane is closed by a barrier with HP. Walking into a barrier that is still standing
  costs `HP / 5` troopers, so shoot it down first. Yellow crates are big rewards behind tough barriers,
  blue `+1` boards are cheap, the middle lane holds a horde with an `x2` at the end.
- Kill the boss to finish the level. Progress is saved on the device.

## Develop
Requires Node 24+ (Capacitor CLI requirement).

```bash
npm install
npm run dev          # play in the browser at http://localhost:5173 (use phone emulation in devtools)
```

## Android
Needs JDK 21 and the Android SDK (`ANDROID_HOME`).

```bash
npm run android:apk  # -> android/app/build/outputs/apk/debug/app-debug.apk
npx cap open android # open in Android Studio
```

### CI / releases
`.github/workflows/android-release.yml` builds a release APK on every push to `main`, on pull requests
(downloadable as a workflow artifact) and on `v*` tags.

- Pushes to `main` replace a single rolling pre-release called **latest**, so the newest build is always at
  `https://github.com/rarspace01/mobileShooter/releases/download/latest/HordeLanes.apk`.
- Tags like `v1.0.0` publish a permanent release that the pipeline never deletes.

Signing: without secrets the release APK is signed with a throwaway debug key (fine for sideloading tests).
For a stable signature (required for updates / Play Store), add these repository secrets:

| Secret | Value |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 release.keystore` |
| `ANDROID_KEYSTORE_PASSWORD` | keystore password |
| `ANDROID_KEY_ALIAS` | key alias |
| `ANDROID_KEY_PASSWORD` | key password |

Create a keystore with:
`keytool -genkeypair -v -keystore release.keystore -alias hordelanes -keyalg RSA -keysize 2048 -validity 10000`

## iOS (later)
The web code is shared. On a Mac with Xcode:

```bash
npm run build
npx cap add ios
npx cap open ios     # then build/run from Xcode
```
