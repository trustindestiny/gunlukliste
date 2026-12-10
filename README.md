# Günlük Liste · C Blok Ameliyathane

C Blok ameliyathanesinin günlük çalışma listesi: personel özeti, görev alanları (nöbet, izin, MR, ders, poliklinik, nakil…), oda / uzman / asistan dağılımı, gün içi program ve A4 yazdırma.

Bütün bilgisayarlar aynı **Supabase** kaydını kullanır. Bir bilgisayarda yapılan değişiklik birkaç saniye içinde diğerlerinde de görünür. Aynı anda farklı bilgisayarlarda değişiklik yapılırsa değişiklikler otomatik birleştirilir.

**Uygulama adresi:** https://trustindestiny.github.io/gunlukliste/

## Bilgisayara uygulama olarak yükleme

1. Adresi **Chrome** ya da **Edge** ile açın.
2. Adres çubuğunun sağındaki **"Yükle"** simgesine (ekranlı bir ok) tıklayın. Simge görünmüyorsa: menü (⋮) → **Yayınla, kaydet ve paylaş → Sayfayı uygulama olarak yükle** (Edge'de: **Uygulamalar → Bu siteyi uygulama olarak yükle**).
3. Uygulama Başlat menüsüne / masaüstüne kendi penceresiyle eklenir.

**Telefonda yazdırma:** Ana ekrana eklenen uygulamada telefon yazdırma penceresini açmazsa **Yazdır / PDF** düğmesi A4 çıktıyı PDF olarak hazırlar; **Paylaş / Yazdır** ile telefonun menüsünden yazdırabilir ya da PDF'i kaydedip gönderebilirsiniz.

Güncellemeler kendiliğinden gelir: uygulama her açılışta internet varsa en yeni sürümü yükler. Sürüm numarası sayfanın en altında yazar.

## Değişiklik yapma

Uygulamanın tamamı tek bir dosyada: `index.html`. Değişikliği GitHub'da dosyayı düzenleyerek ya da Claude'a yaptırarak yapabilirsiniz.

Her değişiklik GitHub'a gönderildiğinde **otomatik testler** çalışır (`Actions` sekmesinde görünür):

1. **Senkron sözleşmesi:** Supabase adresi, anahtarı, tablo/fonksiyon adları ve eşitleme kodu yerinde mi, betiklerde sözdizimi hatası var mı?
2. **İki bilgisayarlı eşitleme testi:** İki sanal bilgisayar sahte bir Supabase'e bağlanıp aynı anda yazar; değişikliklerin birleştiği ve hiçbir cihazın kopmadığı denetlenir.

**Testlerden biri geçmezse yeni sürüm yayınlanmaz**; herkes son çalışan sürümü kullanmaya devam eder. Ne bozulduğu `Actions` sekmesindeki kırmızı işaretli çalışmada Türkçe olarak yazar.

Dokunulmaması gereken yerler için: [SENKRON-KURALLARI.md](SENKRON-KURALLARI.md)

Testleri kendi bilgisayarınızda çalıştırmak isterseniz:

```bash
node tests/contract.mjs
pip install playwright && python -m playwright install chromium
python tests/sync_test.py
```

## Dosyalar

| Dosya | Görevi |
|---|---|
| `index.html` | Uygulamanın tamamı (ekran, yazdırma, Supabase eşitlemesi) |
| `manifest.webmanifest`, `icons/` | Bilgisayara uygulama olarak yükleme bilgileri ve simgeler |
| `sw.js` | Hızlı ve çevrimdışı açılış için önbellek. Supabase isteklerine dokunmaz |
| `mobile-print.js`, `vendor/` | Telefonda yazdırma: tam ekran uygulamada yazdırma penceresi açılamazsa A4 çıktıyı PDF yapıp paylaş menüsünü açar (html2canvas, jsPDF) |
| `tests/` | Senkron sözleşmesi ve iki bilgisayarlı eşitleme testi |
| `.github/workflows/pages.yml` | Testleri çalıştırıp geçerse GitHub Pages'e yayınlayan akış |
