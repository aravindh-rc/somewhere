# Somewhere

A calm file manager for Android. Files sort themselves, you review the day's photos, and nothing leaves your phone.

Works on Android 11 or newer.

## Get the app on your phone

### 1. Make your signing key (once)

Android only accepts an update if it is signed with the same key as the app you already have. You make that key once.

1. Open the key page Claude gave you and tap **Make my key**.
2. Tap **Save a copy** and keep the file somewhere private.
3. Tap **Copy**.

✅ You have a very long line of letters copied, and a backup file.

> **Keep it private.** This repository is public. Never put the key in a file here, an issue or a chat.
> **Don't lose it.** Without the key you can't update the app, only uninstall and start again.

### 2. Give the key to GitHub (once)

1. In this repository open **Settings → Secrets and variables → Actions**.
2. Tap **New repository secret**.
3. Name: `SIGNING_KEY`. Secret: paste the line. Tap **Add secret**.

✅ `SIGNING_KEY` appears in the list. GitHub never shows its value again, not even to you.

### 3. Build the APK

1. Open **Actions → Android APK → Run workflow**.
2. Wait for the green tick, about 5 minutes.

✅ A new version appears under **Releases**.

After this, every change to the app builds a new version by itself.

### 4. Install

1. On your phone, open **Releases** and tap the `.apk` file.
2. Open it. If Android asks, allow your browser to install apps.
3. Open Somewhere, tap the button on the welcome screen, and turn on **Allow access to manage all files**.

✅ Your library appears.

## When something goes wrong

| What you see | What to do |
| --- | --- |
| The build is green but nothing is in Releases | `SIGNING_KEY` is missing. Do step 2, then step 3. |
| "SIGNING_KEY isn't complete" | Part of the line was missed when copying. Delete the secret and add it again. |
| "App not installed" | The installed app was signed with a different key. Uninstall it, then install the new one. Your files and the bin stay on the phone, but your marks are lost. |
| No files appear | Phone **Settings → Apps → Somewhere → All files access** must be on. |

## Good to know

- **The bin** is a hidden folder, `.somewhere-bin`, on your phone's storage. Files there still take up space until you delete them forever.
- **Other apps' private folders** (`Android/data`) are closed to every app by Android itself. **Clean** can ask Android to clear app caches.
- **Delete moves to the bin.** To erase a file for good, use **Delete permanently** in the ⋮ or long-press menu. You have five seconds to undo.
- **Hidden files** have their own place in Library, under Phone storage.
- **Tap opens, long press selects and shows the menu.** Photos, videos, audio, PDFs and zips open in the app. Other files open in the app your phone uses for them.
- **Audio keeps playing** with the screen off. Its controls are in the notification area.
- **Nothing is overwritten.** If a name is taken, the new file gets a number.

## For developers

| Folder | What is inside |
| --- | --- |
| `public/` | The screens. `motion.js` holds every animation. Open `public/index.html` through any local web server to try it with sample files. |
| `android/` | The phone side, in Java. `FileCore.java` does all file work and has no Android code, so it is easy to test. |
| `tools/` | `build-web.mjs` prepares the screens for the APK, `signing.sh` prepares signing, `test.sh` tests the file handling. |
| `test/` | File tests, screen tests and `phone.mjs`, which drives the app on a virtual phone. |

```sh
npm ci
npm test               # file handling, needs Java 21
npm run android:sync   # needs Node 24
```

## Safe folder

Files you move there are locked with AES-256-GCM in a hidden folder, `.somewhere-safe`, on the phone's own storage. The key is locked with your 6-digit PIN (scrypt), and with your fingerprint if you turn that on. The original is deleted only after the locked copy has been read back and matches. The files survive an uninstall, and the PIN opens them again in a new install. Nobody can recover a forgotten PIN. See `SafeCore.java` and `test/SafeCoreTest.java`.

## Words inside files

The app reads printed English in photos, screenshots, scans and PDFs with ML Kit's on-device text reader, and reads text and Office files itself. The words are kept in the app's private storage, outside Android's backup, and are deleted when the file is deleted or goes into the safe folder. ML Kit's usage reporting is taken out, and the app has no internet permission. See `TextFinder.java` and `WordsCore.java`.

The APK is for 64-bit ARM phones (arm64-v8a).
