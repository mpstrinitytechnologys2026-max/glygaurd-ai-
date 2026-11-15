# GlyGuard AI — Google Play Store Upload Guide

This project is pre-configured with **Capacitor Android** (`com.glyguard.ai`) and **Progressive Web App (PWA)** support so you can build a signed Android App Bundle (`.aab`) for Google Play Console.

---

## 1. Prerequisites
- **Android Studio** (Ladybug or newer) with **Android SDK 35 (Android 15)** installed
- **JDK 17+** (included with Android Studio)

---

## 2. Create Your Upload Keystore (One-Time Setup)
Google Play requires `.aab` releases to be signed with your private upload key. Keep this file private and **never commit it to Git**.

Run inside the `android/` folder:
```bash
keytool -genkey -v -keystore app/upload-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias glyguard-upload
```

Then copy `android/keystore.properties.example` to `android/keystore.properties` and fill in your credentials:
```properties
storeFile=upload-keystore.jks
storePassword=YOUR_STORE_PASSWORD
keyAlias=glyguard-upload
keyPassword=YOUR_KEY_PASSWORD
```

---

## 3. Build a Direct Sideloadable Android APK (`.apk`)
For testing or downloading directly onto Android phones without Google Play:

1. Initialize the native Android project once (creates `android/`):
```bash
npm run android:init
```
2. Build the web bundle pointing to your live HTTPS backend and generate the APK:
```bash
VITE_API_BASE_URL=https://your-deployed-domain npm run android:apk
```
The installable APK will be generated at:
`android/app/build/outputs/apk/debug/app-debug.apk`

For a signed release APK (using your `android/keystore.properties`), run:
```bash
VITE_API_BASE_URL=https://your-deployed-domain npm run android:apk:release
```

---

## 4. Build the Release App Bundle (`.aab`)
From the project root:
```bash
npm run android:aab
```
Or open in Android Studio and use **Build > Generate Signed Bundle / APK > Android App Bundle**:
```bash
npm run android:open
```

The signed release bundle will be generated at:
`android/app/build/outputs/bundle/release/app-release.aab`

*(For a local test build when calling external HTTPS APIs from the native app, set `VITE_API_BASE_URL=https://your-deployed-domain` before running `npm run android:sync`.)*

---

## 4. Google Play Console Declarations Checklist
When creating your store listing for **`com.glyguard.ai`**:

1. **App Category**: `Medical` (or `Health & Fitness`).
2. **Health Apps Declaration**:
   - Select diabetes / blood glucose & blood pressure tracking features.
   - Reference the built-in **Medical & Clinical Disclaimer** shown on first launch and inside **Profile / Settings**.
3. **Privacy Policy URL**:
   - Host your public Privacy Policy page matching the in-app **Privacy Policy & Data Safety** screen (contact: `danielmps72@gmail.com`).
4. **Data Safety & Account Deletion**:
   - In-app **Delete Account & Local Health Data** is built into **Profile / Settings** across Patient, Caregiver, and Doctor views.
5. **Permissions Justification** (declared in `AndroidManifest.xml`):
   - `BLUETOOTH_SCAN` & `BLUETOOTH_CONNECT`: Continuous BLE smartwatch & CGM vitals sync.
   - `ACCESS_FINE_LOCATION`: Nearby emergency hospital finder and SOS map links.
   - `CAMERA`: Foot & wound photo monitoring.
   - `RECORD_AUDIO`: Voice-first logging for accessibility.
   - `POST_NOTIFICATIONS`: Critical glucose & blood pressure alerts.
6. **TWA Digital Asset Links (Optional for Web Deep Links)**:
   - Update `public/.well-known/assetlinks.json` with your Play App Signing **SHA-256 certificate fingerprint** from Play Console > *Setup > App signing*.
