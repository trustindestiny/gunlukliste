# Bu depoda çalışırken (Claude ve diğer yardımcılar için)

- Uygulamanın tamamı `index.html`. Kullanıcı Türkçe konuşur; arayüz metinleri Türkçedir.
- **Supabase eşitlemesini bozma.** `SENKRON-KURALLARI.md` dosyasındaki değerlere ve fonksiyonlara dokunma; veri alanlarını yeniden adlandırma ya da silme (yeni alan eklemek serbest).
- Yazdırma görünümü yalnızca `<style id="print-engine-v2">` bölümünden yönetilir. Yeni `@media print` yamaları ekleme; o bölümü düzenle.
- Telefonda yazdırma `mobile-print.js` ile yapılır: PDF, `@media print` kurallarını taklit ederek üretilir; yazdırma görünümünü değiştirince telefon PDF'i de aynı şekilde değişir. Yeni dosya eklersen `sw.js` önbellek listesine ve `.github/workflows/pages.yml` yayın klasörüne de ekle.
- Kullanıcının özellikle istediği şeylere dokunma: MR listesindeki sabit isimler (`MR_FIXED_NAMES`), nakil uzmanları (`TRANSPLANT_EXPERT_NAMES`, Pelin Karaaslan önceliği).
- Personel değişiklikleri tarih bazlıdır: seçili gün ve sonrası etkilenir, geçmiş günlerin kaydı (`dailyStaff`) korunur.
- Her değişiklikten sonra testleri çalıştır:
  - `node tests/contract.mjs`
  - `python tests/sync_test.py` (gerekirse `CHROME_PATH` ile tarayıcı yolu verilebilir)
- Yayına çıkan bir değişiklikte `index.html` içindeki `APP_VERSION` ve alt bilgideki sürüm etiketini güncelle (biçim: `YYYY.AA.GG-n`).
