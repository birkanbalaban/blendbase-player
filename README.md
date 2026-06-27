# SonicGlass

SonicGlass; yerel dosyalar, Spotify ve SoundCloud icin Electron tabanli masaustu muzik oynaticisidir.

## Ozellikler

- Kalici yerel kutuphane, favoriler, gecmis ve oynatma oturumu
- Playlist olusturma, duzenleme, silme ve surukleyerek siralama
- Bagimsiz oynatma kuyrugu, shuffle, repeat ve crossfade
- Web Worker tabanli BPM, musical key, guven ve loudness analizi
- Olculen gain ile ses normalizasyonu ve 10-band EQ
- Yerel metadata/kapak okuma, override ve MP3 ID3 geri yazma
- Fullscreen Now Playing, always-on-top mini player ve sistem medya tuslari
- Spotify PKCE ve SoundCloud OAuth 2.1 token yenileme
- Isletim sistemi anahtarligiyla sifreli token kasasi

## Gelistirme

```bash
npm install
npm start
```

## Ayarlar

Ayarlar menüsündeki önemli seçenekler:

- **Auto Crossfade**: Parçalar arası otomatik geçişi açar/kapatır.
- **Crossfade Duration**: Geçiş süresini 1–15 saniye arasında ayarlar.
- **Remember Last View**: Son açılan sayfayı hatırlar.
- **Restore Last Track**: Son çalınan parçayı ve ilerlemeyi geri yükler.
- **Auto Play on Launch**: Son oturum çalıyorsa açılışta otomatik devam eder.

## Dogrulama

```bash
npm test
npm run check
```

`check`; birim testlerini, uretim bagimlilik audit'ini, HTML/worker girislerini ve Electron guvenlik ayarlarini denetler.

## Paketleme

```bash
npm run pack   # release/mac-arm64/SonicGlass.app
npm run dist   # DMG ve ZIP
```

Yerel unsigned paket uretilebilir. Genel dagitim icin gecerli bir Apple Developer ID Application sertifikasi ve notarization kimlik bilgileri gerekir.
