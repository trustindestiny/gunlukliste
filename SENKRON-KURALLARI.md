# Senkron kuralları — Supabase eşitlemesini bozmamak için

Bütün bilgisayarlar Supabase'deki **tek bir kaydı** (`shared_app_state` tablosu, `cblok-main` satırı) okur ve yazar. Aşağıdakiler değişirse cihazlar ortak listeyi göremez ya da birbirinin değişikliğini ezer.

## Kesinlikle değiştirilmeyecekler

`index.html` içinde **"BULUT SÖZLEŞMESİ — DEĞİŞTİRMEYİN"** başlıklı bölüm:

| Değer | Neden |
|---|---|
| `CLOUD_URL` = `https://wfyehlqmdvykjlhkjtbv.supabase.co` | Supabase projesinin adresi |
| `CLOUD_PUBLIC_KEY` = `sb_publishable_…` | Projeye bağlanma anahtarı |
| `CLOUD_ROW_ID` = `cblok-main` | Ortak kaydın satır kimliği |
| Tablo adı `shared_app_state` | Verinin durduğu tablo |
| Fonksiyon adı `write_shared_app_state` | Sürüm (revision) kontrollü yazma; aynı anda yazmaları yakalar |
| Yerel anahtar `ameliyathanePlanlamaPaperV3` | Tarayıcıdaki kopya; değişirse eski kayıtlar görünmez |

Eşitleme fonksiyonları da yerinde kalmalı: `initializeCloudBeforeApp`, `saveCloudStateNow`, `scheduleCloudSave`, `applyIncomingCloudState`, `mergeRemoteIntoLocal`, `cloudMerge3`, `processPendingCloudUpdate`, `validCloudState`.

## Dikkat edilecekler

- **Veri yapısı:** Kayıttaki alan adlarını (`rooms`, `staff`, `events`, `dailyNotes`, `dailyRooms`, `dailyStaff`, `settings`…) değiştirmeyin ya da silmeyin. Yeni alan **eklemek** güvenlidir. Eski sürümü açık kalan bir bilgisayar yeni alanı tanımaz ama silmez.
- **Kimlikler:** Oda, olay ve personel kayıtlarının `id` değerleri birleştirmede kullanılır. Kayıtları kimliksiz bırakmayın.
- **Çakışma davranışı:** Aynı anda gelen değişiklikler birleştirilir. Eski "çakışmada eşitlemeyi durdur" davranışını (`cloudConflict = true`) geri getirmeyin. Cihaz sessizce kopar.
- **Supabase tarafı:** Tabloyu, `write_shared_app_state` fonksiyonunu ve canlı güncelleme (Realtime) ayarını Supabase panelinden değiştirmeyin.
- **Tüm bilgisayarlar aynı sürümü kullanmalı.** Uygulama adresinden açılan sürüm her açılışta kendini günceller. Eski bir `.html` dosyasını doğrudan açarak kullanmayın.

## Testler bunu nasıl korur?

GitHub'a gönderilen her değişiklikte `tests/contract.mjs` yukarıdaki değerleri ve fonksiyonları denetler. `tests/sync_test.py` ise iki sanal bilgisayarla gerçek bir eşitleme senaryosu çalıştırır. Biri bile başarısız olursa **yayın yapılmaz**; canlıdaki son çalışan sürüm olduğu gibi kalır.

Bir değeri bilerek değiştirmeniz gerekirse (örneğin yeni bir Supabase projesine taşınma), önce bütün bilgisayarları aynı anda geçirecek bir plan yapın, sonra `tests/contract.mjs` içindeki beklenen değerleri de güncelleyin.
