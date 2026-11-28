# BlendBase

BlendBase is a local-first desktop music player for macOS, built with Electron and the Web Audio API. It combines library management, playback controls, audio analysis, smart playlists, and a Clementine/Strawberry-inspired mood bar in one focused interface.

> **Project status:** active beta. Local playback and library features are the current focus. Spotify and SoundCloud integrations remain experimental and are not part of the supported core workflow yet.

![BlendBase library](docs/screenshots/library.png)

## Highlights

- Local library import for MP3, FLAC, WAV, AIFF/AIF, OGG, AAC, M4A, and Opus
- Persistent folder access, manual rescan, file-change tracking, and Library Health diagnostics
- BPM, musical key, loudness, normalization gain, and 1,000-point mood-bar analysis
- Manual and rule-based smart playlists, harmonic mixes, drag-and-drop, and multi-select
- M3U/M3U8 playlist import and export
- Independent automatic and manual-skip crossfade controls
- Dual-channel preload for smoother local track transitions
- Playback recovery for missing, damaged, or unsupported local files
- 10-band equalizer, queue management, favorites, history, lyrics, and metadata editing
- Portable data backup and encrypted credential storage through the operating-system keychain

## Library Health

BlendBase keeps track of missing files, playback failures, incomplete analysis, and missing artwork. Rescan and targeted analysis actions are available directly from the diagnostics view.

![BlendBase Library Health](docs/screenshots/library-health.png)

## Getting Started

Requirements:

- Node.js 22.12 or newer
- npm
- macOS for the packaged desktop build

```bash
git clone https://github.com/birkanbalaban/blendbase-player.git
cd blendbase-player
npm install
npm start
```

## Development

```bash
npm test        # Unit tests
npm run check   # Tests, dependency audit, and app verification
npm run smoke   # Electron integration smoke test
```

## Packaging

```bash
npm run pack    # Unpacked macOS application
npm run dist    # DMG and ZIP artifacts
```

Local unsigned builds are supported. Public macOS distribution requires an Apple Developer ID Application certificate and notarization credentials.

## Architecture

The UI and playback orchestration live in Electron. Audio analysis runs in a Web Worker, while playlist rules, queue behavior, preload policy, playback recovery, persistence, and library diagnostics are separated into small testable modules.

BlendBase currently uses two `HTMLAudioElement` channels for crossfade and preload transitions. This reduces audible gaps but does not claim sample-accurate gapless playback.

## Privacy

Local music files and analysis data remain on the device. OAuth tokens, when integrations are used, are stored through Electron's secure storage backed by the operating-system keychain.

## License

[ISC](LICENSE)
