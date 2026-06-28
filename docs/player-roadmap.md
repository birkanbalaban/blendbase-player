# SonicGlass Player Roadmap

## Tamamlanan temel

- Yerel, Spotify, SoundCloud ve demo parcalarini ortak kutuphane modelinde gostermek
- Yerel playlist olusturma, silme ve kalici saklama
- Hedef playlist secerek parca ekleme ve playlistten cikarma
- Playlist baglaminda sirali oynatma
- Bagimsiz oynatma kuyrugu, Play Next, kuyruktan kaldirma ve kuyrugu temizleme
- Shuffle, repeat all, repeat one ve liste sonunda durma davranislari
- Yerel dosyalarda baslik, sanatci, album, yil, tur, parca numarasi, kapak ve sure okuma
- Gercek PCM verisinden BPM ve tonal key tahmini
- Kutuphane ve playlist bazinda toplu analiz, ilerleme ve hata durumu
- Analiz sonuclarini kalici onbellekte saklama
- Yerel klasor iznini IndexedDB ile saklama ve acilista kutuphaneyi geri yukleme
- Son gorunum, parca, kuyruk, ilerleme ve caliyor durumunu geri yukleme
- Oturum geri yukleme ve acilista otomatik devam tercihleri
- Playlist yeniden adlandirma, aciklama ve surukleyerek parca siralama
- Ozel/otomatik playlist kapagi ve playlistleri surukleyerek siralama
- Library, Local, Queue, album, artist ve servis listelerinden playlistlere surukle-birak aktarim
- Tokenlari haric tutan tasinabilir playlist, gecmis, metadata ve ayar yedegi
- Kuyrukta surukle-birak siralama
- Kalici favoriler ve gercek calinma gecmisi
- Media Session ile sistem medya tuslari ve seek kontrolleri
- Web Worker tabanli iptal edilebilir BPM/key/loudness analizi
- Strawberry/Clementine ile uyumlu 128 FFT bandi, 24 Bark bandi, 100 ms zaman cozunurlugu ve 1000 renk ornegiyle cache'lenen mood bar
- BPM ve key guven skorlari ile analiz sonuc paneli
- Olculen gain degerine dayali gercek ses normalizasyonu
- Kalici ve gercek 1-15 saniye crossfade / 0-2 saniye pause fade ayarlari
- Birbirinden bagimsiz otomatik crossfade ve manuel Next/Previous crossfade modlari
- Yerel parca metadata duzenleme ve kalici uygulama override'lari
- Yazma izni olan MP3 dosyalarina kapak/BPM/key korunarak ID3v2.3 geri yazma
- Spotify PKCE refresh token, 401 retry ve rate-limit hata yonetimi
- SoundCloud OAuth 2.1 PKCE, tek kullanimlik refresh token rotasyonu ve yetkili stream cozumu
- Isletim sistemi anahtarligi, atomik kalicilik ve bozuk dosya toparlamali sifreli token/client-secret kasasi
- Siki CSP, ana pencere navigasyon kilidi ve preload'suz sandbox OAuth popup izolasyonu
- Uygulama icinde calisan localhost OAuth callback sunucusu ve state/origin dogrulamasi
- Sanatci detay sayfasi ve sanatci baglaminda sirali oynatma
- Ayri fullscreen Now Playing deneyimi ve always-on-top mini player penceresi
- Klavye seek/navigasyon, ARIA slider/modal/status ve focus-visible erisilebilirligi
- Yerel dosyadaki gercek gomulu sozleri gosteren lyrics paneli
- Electron 41 tabanli ASAR paketleme, ozel macOS ikonu, DMG ve ZIP artifact'leri
- Test/audit/HTML guvenlik denetimini birlestiren `npm run check` kapisi
- Crossfade, 10-band EQ, ses seviyesi, seek ve gorsellestirici temeli
- AND/OR kurallari, siralama, limit ve canli onizlemeli salt-okunur akilli playlistler
- Kalici play/skip sayisi, son calinma ve kutuphaneye eklenme istatistikleri
- Crossfade onceligini koruyan yerel/demo sonraki parca preload gecisi

## Siradaki urun asamalari

1. Gercek hesaplarla Spotify/SoundCloud uc-uca entegrasyon matrisi
2. Gecerli Developer ID ile imzalama, Apple notarization ve otomatik guncelleme

## Tamamlanma olcutu

Tam player hedefi; yukaridaki urun asamalari uygulanip yerel dosya, playlist,
kuyruk, analiz, yeniden baslatma ve harici servis akislari gercek uygulamada
uc uca dogrulanmadan tamamlanmis sayilmaz.
