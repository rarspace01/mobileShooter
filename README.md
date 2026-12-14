# Swarm Lanes

A 3D lane shooter for mobile: steer your squad of troopers, pick the right gates to grow it,
shoot down barriers, swat the swarms and defeat the boss at the end of each level.

Built with **Three.js** (rendering) + **Vite** (bundling) + **Capacitor** (native Android / iOS shell).

## How to play
- Drag left/right to steer (or ← → / A D keys, or a controller's left stick / d-pad). Troopers fire automatically.
- Enter / Space or controller Ⓐ / Start presses the menu buttons; M or controller View toggles sound.
- ⏸ (top right), Esc / P or controller Start pauses: resume, restart the level, sound, graphics or back to the main menu.
  The game also pauses by itself when the app goes to the background.
- **RESET PROGRESS** (start screen and pause menu, tap twice) deletes the saved level and settings.
- Graphics button (top right): **AUTO** starts in high quality and drops to low by itself if the frame rate stays
  below ~35 fps; **HIGH** / **LOW** force a mode. Low renders at reduced resolution, draws fewer troopers, bullets,
  particles and scenery (the real squad size and damage are unchanged).
- The game is set in Ghana. Levels take place in **Accra** (painted shopfronts, trotros), **Kumasi market**
  (stalls under umbrellas), the **northern savanna** (baobabs, Sudano-Sahelian mud buildings), **Kakum forest**
  (rainforest, canopy walkways) and **the coast** (palms, fishing canoes, the sea).
- Blue Kente gates (`+N`, `xN`) grow the squad, red ones (`-N`, `÷N`) shrink it.
- The enemy is a swarm of pests: **mosquitoes**, tougher **tsetse flies** and big **cockroaches**. Swat the swarm!
- Lane sections: each lane is closed by a barrier with HP (a sign in front of a broken-down trotro or a market
  stall). Walking into a barrier that is still standing costs `HP / 5` troopers, so shoot it down first.
  Bonus boards (with a Sankofa symbol and a carved stool on top) are big rewards behind tough barriers,
  `+1` boards with a brass gold weight are cheap, the middle lane holds a swarm with an `x2` at the end.
- Weapons come from cocoa crates (marked with the Dwennimmen symbol): **Slingshot** → **Pure Water**
  (water sachets) ×1.6 → **Cocoa Cannon** ×2.4 → **Kente Beam** ×3.3 fire rate.
- Some gates have a twist: **SHOOT ▲** gates go up by one for every few hits (a `-N` turns into a `+`),
  and rotating gates swap their values every couple of seconds.
- Obstacles: **rolling cocoa pods and coconuts** sweeping across the road,
  **bamboo spike traps** that flash orange before popping up (one lane always stays safe), **slingshot towers**
  that shoot stones at the squad until destroyed, and **palm-oil drums** in the hordes that blow up nearby
  enemies (and troopers) when shot.
- New elements come one at a time: each one first shows up on its own in its simplest form (the level banner says
  **NEW: ...**), the next level brings variations of it, then the next element follows. Levels 1–4 each bring a
  new boss; then saw blades (3), trotro walls (5), slingshot towers (7), palm-oil drums (9), cockroaches (11),
  spike traps (13), gates that grow when shot (15), 3-way gates (17) and swapping gates (19).
- Kill the boss to finish the level. Four bosses, each with its own attack, always marked on the ground first:
  **Sasabonsam** (the forest creature of Akan legend: drops from the trees, stomps shockwaves with one safe gap,
  throws rocks), **Iron Tank** (strafes and shells you), **Kwaku Ananse** (the trickster spider: webs that slow
  the squad down, swarms of spiderlings) and **Rampage Bull** (marks a lane and charges down it).
  Below 40% HP every boss attacks faster. Progress is saved on the device.
- Difficulty adapts to the player: it grows slowly from level to level and is scaled by a hidden skill rating.
  Winning with most of your troopers still alive makes the next levels a bit harder; losing makes them easier
  (fewer and weaker enemies, slower bosses that mark their attacks longer and hit softer). **RESET PROGRESS** also resets the rating.
- The build version is shown on the start screen and in the pause menu. A new version resets the saved level and
  skill rating (sound and graphics settings are kept).
- Big squads stack: once there are more troopers than can be drawn, 10 blue become 1 green, 10 green 1 yellow
  and 10 yellow 1 red. Higher ranks march in front; the count is unchanged.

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

## Windows / Linux (desktop app)
The same web build is wrapped with Electron (`electron/main.cjs`). It starts fullscreen; F11 toggles fullscreen.

```bash
npm run desktop       # run locally
npm run desktop:win   # release/SwarmLanes-Setup.exe (x64 + ARM64) + SwarmLanes-Portable-{x64,arm64}.exe (on Windows)
npm run desktop:linux # release/SwarmLanes-{x86_64,arm64}.AppImage + SwarmLanes_{amd64,arm64}.deb (on Linux)
```

Linux: `chmod +x SwarmLanes-x86_64.AppImage && ./SwarmLanes-x86_64.AppImage`, or `sudo apt install ./SwarmLanes_amd64.deb`
(use the `arm64` files on a Raspberry Pi 4/5 with a 64-bit OS or other ARM64 machines).

## Browser / Xbox / iPhone
CI deploys the web build to GitHub Pages: https://rarspace01.github.io/mobileShooter/
(one-time setup: repository Settings → Pages → Source: **GitHub Actions**). It runs in desktop browsers
and in Microsoft Edge on Xbox One / Series with a controller.

It is an installable web app (manifest + service worker): on iPhone open the link in Safari and use
Share → **Add to Home Screen** to get a full-screen app icon. After the first visit it also works offline.

## Icons
All icons (web, iOS, Android launcher, Windows) are generated by `python3 scripts/make-icons.py`.

### CI / releases
`.github/workflows/build-release.yml` builds the Android APK, the Windows installer/portable exe and the Linux AppImage/.deb on every push
to `main`, on pull requests (downloadable as workflow artifacts) and on `v*` tags, and deploys the web build to Pages.

- Pushes to `main` replace a single rolling pre-release called **latest**, so the newest build is always at
  `https://github.com/rarspace01/mobileShooter/releases/download/latest/SwarmLanes.apk`
  (and the Windows / Linux files for x64 and ARM64, see the release notes).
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
`keytool -genkeypair -v -keystore release.keystore -alias swarmlanes -keyalg RSA -keysize 2048 -validity 10000`

## iOS (later)
The web code is shared. On a Mac with Xcode:

```bash
npm run build
npx cap add ios
npx cap open ios     # then build/run from Xcode
```
