<div align="center">

<img src="docs/logo.png" width="128" alt="OpenReader logo">

# OpenReader

**A fast, private RSS reader that keeps everything on your phone.**

[![Release](https://img.shields.io/github/v/release/mm-as-i-am/openreader?label=release&color=1976d2)](https://github.com/mm-as-i-am/openreader/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/mm-as-i-am/openreader/android-release.yml?branch=main&label=build)](https://github.com/mm-as-i-am/openreader/actions/workflows/android-release.yml)
[![License](https://img.shields.io/github/license/mm-as-i-am/openreader?color=1976d2)](LICENSE)

[Install](#install) · [Features](#what-you-get) · [Privacy](#privacy) · [Build](#build-from-source) · [Releases](https://github.com/mm-as-i-am/openreader/releases) · [Issues](https://github.com/mm-as-i-am/openreader/issues)

[![Download APK](https://img.shields.io/badge/Download_APK-1976d2?style=for-the-badge&logo=android&logoColor=white)](https://github.com/mm-as-i-am/openreader/releases/latest)

</div>

---

OpenReader brings the sites you follow into one list and saves the articles on your phone. There is no account to create and no OpenReader server in between: the app fetches each feed directly from the site that publishes it.

It was inspired by gReader, a great Android reader that disappeared a long time ago. OpenReader keeps the look and feel of that good old app and adds some new ideas.

## Screenshots

<div align="center">

| Subscriptions | Articles | Reading | Grid |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/01-subscriptions.png" width="180" alt="Subscription list with tags, feeds and unread counts"> | <img src="docs/screenshots/02-articles.png" width="180" alt="Article list with previews and pictures"> | <img src="docs/screenshots/03-article.png" width="180" alt="An open article with a large picture"> | <img src="docs/screenshots/08-grid.png" width="180" alt="Articles shown as a picture grid"> |

| Dark theme | Automations | List fonts | Cards |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/05-dark.png" width="180" alt="Article list in the dark theme"> | <img src="docs/screenshots/06-automations.png" width="180" alt="Automations that tag articles by search word"> | <img src="docs/screenshots/07-fonts.png" width="180" alt="Font, size and line height settings for lists"> | <img src="docs/screenshots/04-cards.png" width="180" alt="Articles shown as cards"> |

**Two panes in landscape**

<img src="docs/screenshots/09-landscape.png" width="740" alt="Landscape view with subscriptions on the left and articles on the right">

</div>

## Install

[<img src="https://raw.githubusercontent.com/ImranR98/Obtainium/main/assets/graphics/badge_obtainium.png" alt="Get it on Obtainium" height="80">](https://apps.obtainium.imranr.dev/redirect?r=obtainium://add/https://github.com/mm-as-i-am/openreader)[<img src="https://raw.githubusercontent.com/machiav3lli/oandbackupx/034b226cea5c1b30eb4f6a6f313e4dadcbb0ece4/badge_github.png" alt="Get it on GitHub" height="80">](https://github.com/mm-as-i-am/openreader/releases/latest)

**Obtainium:** installs OpenReader and keeps it up to date. With [Obtainium](https://github.com/ImranR98/Obtainium) already on your phone, tap the badge there, or add this address in the app:

```text
https://github.com/mm-as-i-am/openreader
```

**GitHub:** download the `.apk` file from the latest release and open it on your phone. Allow installs from your browser or file manager if Android asks.

**Requirements:** Android 7.0 or newer on a 64-bit ARM (arm64-v8a) phone.

**iOS:** there is no published build, but you can [build it yourself](#ios).

## What you get

### Reading

- List, grid and cards views
- The feed's own text, or the full web page inside the app
- Separate typeface, size and line height for articles and for lists
- Read aloud, with a language you can set per feed
- Swipe left or right to move between articles
- Mark as read while scrolling

### Organizing

- Stars and tags
- Automations that tag articles matching a search word, and can also save them for offline reading and notify you
- Search across your articles

### Finding feeds

- Search by keyword, or paste a site or feed address
- Follow any topic through Google News
- Import and export subscriptions as OPML

### Sync and offline

- Background sync every 1 to 24 hours, on any connection or on Wi-Fi only
- New article notifications
- Full article pages saved for offline reading, set per feed
- Cleanup rules for read and unread articles, with an option to keep starred ones

### Comfort and security

- Light, dark and system themes
- Two panes in landscape
- Biometric app lock and screenshot blocking
- Automatic daily or weekly backup of subscriptions and settings to a folder you choose
- English and German

## Privacy

Subscriptions, articles, stars, tags and settings are stored on your phone. These are the times the Android app contacts someone else:

| What you do | Who is contacted |
| --- | --- |
| Refresh a feed | The site that publishes the feed |
| Read an article with pictures | The sites hosting the pictures. Pictures for unread articles are also downloaded during sync. You can turn pictures off for everything or per feed. |
| Open the web view, or save full pages for offline | The article's own site |
| Search for a feed by keyword | Feedly receives the search text and your language |
| Follow a topic | Google News receives the topic when you add it and on each refresh |
| Add a feed that needs an icon | The site hosting the icon named by the feed or by the Feedly search result. If that gives no usable icon, DuckDuckGo receives the site's hostname. You can turn DuckDuckGo off. |
| Star, tag, search your articles or change settings | Nobody |

Backups contain your subscriptions and settings. They do **not** contain articles, stars or tags.

## Build from source

OpenReader is built with [Expo](https://expo.dev) and React Native. You need Node.js 22.

```bash
git clone https://github.com/mm-as-i-am/openreader.git
cd openreader
npm ci
npx expo start
```

Press `w` to open the web version. On a phone, use a development build, because the app includes native modules that Expo Go does not have.

Run the checks:

```bash
npm run lint
npm run typecheck
npm test
```

### Android

**On your own computer.** No Expo account needed. You need JDK 17 and the Android SDK, with `JAVA_HOME` and `ANDROID_HOME` set and the SDK licenses accepted. After `npm ci`:

```bash
npx expo prebuild --platform android
cd android
./gradlew assembleRelease
```

The APK is written to `android/app/build/outputs/apk/release/app-release.apk`.

It is signed with a public debug key. That is fine for trying it on your own phone, but [set up your own key](https://docs.expo.dev/guides/local-app-production/) before sharing it. It cannot update an OpenReader installed from GitHub or Obtainium, because the signatures differ. Uninstall that one first, which deletes its articles, stars and tags.

`android/` is generated and ignored by git. Run prebuild again after changing `app.json` or native packages. Each run recreates the folder, which removes any signing setup inside it. Prebuild also edits the scripts in `package.json`; do not commit that change.

**In the cloud with [EAS](https://docs.expo.dev/build/introduction/).** Uses your own Expo account and project:

```bash
npx eas-cli build -p android --profile preview
```

### iOS

Requires iOS 16.4 or newer. The project has no iOS bundle identifier yet, so Expo asks for one on the first build. Pick your own, for example `com.yourname.openreader`.

Building on a Mac with Xcode needs no Expo account. Only the route without a Mac does.

**Simulator, on a Mac with Xcode.** No Apple Developer account needed:

```bash
npx expo run:ios --configuration Release
```

**Your own iPhone, on a Mac with Xcode.** Needs a paid Apple Developer account, because the app uses the push notification entitlement:

```bash
npx expo run:ios --device --configuration Release
```

**Your own iPhone, without a Mac.** EAS builds it in the cloud. This also needs a paid Apple Developer account, plus your own Expo account and project. Register the phone first, then build and open the install link on it:

```bash
npx eas-cli device:create
npx eas-cli build -p ios --profile preview
```

Feeds and pictures served over plain `http://` do not load on iOS, because the project only allows them on Android.

## How releases work

Every push to `main` that changes the app builds a new APK and publishes it as a [GitHub release](https://github.com/mm-as-i-am/openreader/releases). Pushes that only touch docs, tests or repo tooling are skipped. Maintainers can also start a release by hand from the [Actions page](https://github.com/mm-as-i-am/openreader/actions/workflows/android-release.yml).

The commit messages since the previous release become the release notes, leaving out commits that did not change the app. The app shows the notes once after updating.

## Contributing

Found a bug or have an idea? [Open an issue](https://github.com/mm-as-i-am/openreader/issues). Pull requests are welcome.

## License

[MIT](LICENSE)
