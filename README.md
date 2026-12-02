# PVGR Production Hub — Android APK (Offline Only)

This project packages the existing Production Hub interface as an Android APK using Capacitor. All records are stored on the device in localStorage. There is no Firebase, Supabase, account server, or cloud sync.

## First local admin login
- Email: `admin@pvgr.local`
- Password: `PVGR@12345`

Change this password before sharing the device. This local login is only an in-app gate, not a secure multi-user identity service. Staff accounts created inside the app are stored on this same device.

## Build the APK with GitHub Actions
1. Extract this ZIP. Upload the complete folder contents to the root of a GitHub repository (same branch, normally `main`).
2. Open the repository → **Actions** → **Build PVGR Android APK**.
3. Select **Run workflow** if it has not started automatically, then run it on `main`.
4. Wait for the green success mark. Open that workflow run and download the artifact named **PVGR-Production-Hub-APK**.
5. Extract the artifact ZIP on Android and install `app-debug.apk`. If Android asks, allow installation from that source.

The workflow creates the Android project, bundles PDF/Excel/chart libraries locally, and builds an installable debug APK. This chat environment cannot run the Android SDK build itself; GitHub Actions performs that build and exposes the APK artifact.

## Data and offline behaviour
- Staff, company profile, production entries, status history and settings remain on this device/browser app storage.
- Use Backup/Restore inside the app before changing phones or clearing app data.
- No automatic transfer or sync between phones.
- PDF/Excel/chart libraries are bundled into the app, so report generation does not need an internet connection. Android share targets are provided by apps installed on the phone.

## Notes
The initial local admin password is a starter credential. It is not a replacement for server-backed authentication. Keep the APK and device private.
