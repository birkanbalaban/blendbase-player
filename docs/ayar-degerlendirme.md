# Ayar Değerlendirme — SonicGlass

## Mevcut durum
Uygulamada EQ, volume, vizüalizer, crossfade ve bazı bağlantı ayarları mevcut. Ancak kullanıcı deneyimini tamamlamak için birkaç önemli kalıcılık ve başlatma davranışı eksik:

- Son görüntülenen sayfayı hatırlama yok.
- Son çalınan parçayı ve ilerlemeyi geri yükleme yok.
- Açılışta son oturumdan otomatik oynatma yok.
- Ayar değerleri için tek ve test edilebilir bir doğrulama katmanı yok.
- Bazı ayarlar yalnızca UI’da var, davranışa bağlanması eksik.

## Önceliklendirilmiş iyileştirme listesi

### 1) Startup restore ve navigasyon kalıcılığı
**Neden önemli:** Kullanıcı her açılışta aynı yerde devam etmek ister. Özellikle müzik oynatıcıda son parça/son sayfa akışı kritik.

**Eklenmesi gerekenler:**
- `Remember Last View`
- `Restore Last Track`
- `Auto Play on Launch`

**Beklenen davranış:**
- Son görülen sayfa, son açılışta geri yüklenir.
- Son parça ve progress geri gelir.
- Kullanıcı oynatma sırasında kapattıysa, auto play açıksa açılışta devam eder.

### 2) Ayar doğrulama ve güvenli persistence
**Neden önemli:** Yanlış localStorage verisi uygulamayı bozabilir.

**Eklenmesi gerekenler:**
- Sayısal sınır kontrolü
- Boolean normalizasyonu
- Geçersiz view adlarını reddetme
- Bozuk JSON için fallback

### 3) Crossfade yapılandırmasını sadeleştirme
**Neden önemli:** Geçiş kalitesi kullanıcı algısını en çok etkileyen ayarlardan biri.

**Eklenmesi gerekenler:**
- Tek noktadan ayar
- Aç/kapat toggle
- Süre slider’ı
- Kalıcı saklama

### 4) Ayarların test edilebilir hale getirilmesi
**Neden önemli:** UI ayarları save/load zincirinde kolayca kırılır.

**Eklenmesi gerekenler:**
- Ayrı settings manager modülü
- Persist/restore testleri
- Startup context çözümleme testi

## Uygulanan kararlar
- Ayarlar için `settings-manager.js` adlı test edilebilir bir katman eklendi.
- Crossfade tek ayar noktası olarak `Settings > Audio` içinde tutuldu.
- Startup davranışları da kalıcı hale getirildi.

## Doğrulama yaklaşımı
- LocalStorage’a yazma/okuma
- Boolean ve sayı normalizasyonu
- Startup context çözümleme
- Node test runner ile otomatik doğrulama
