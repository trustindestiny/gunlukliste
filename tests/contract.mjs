// Senkron sözleşmesi denetimi: index.html'de bulut bağlantısını belirleyen değerler ve
// eşitleme fonksiyonları yerinde mi, sayfadaki betikler sözdizimi hatası içermiyor mu?
// Çalıştırma: node tests/contract.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const errors = [];
const must = (cond, msg) => { if (!cond) errors.push(msg); };

// 1) Bulut sözleşmesi: bu değerler değişirse cihazlar ortak listeyi göremez.
const CONTRACT = {
  "CLOUD_URL": "const CLOUD_URL='https://wfyehlqmdvykjlhkjtbv.supabase.co';",
  "CLOUD_PUBLIC_KEY": "const CLOUD_PUBLIC_KEY='sb_publishable_9GJtnP6WBGra_G02kj3HSQ_juVopNJM';",
  "CLOUD_ROW_ID": "const CLOUD_ROW_ID='cblok-main';",
};
for (const [name, line] of Object.entries(CONTRACT)) must(html.includes(line), `${name} değişmiş ya da silinmiş. Beklenen: ${line}`);
must(/from\('shared_app_state'\)/.test(html), "Tablo adı 'shared_app_state' kullanılmıyor.");
must(/rpc\('write_shared_app_state'/.test(html), "Yazma fonksiyonu 'write_shared_app_state' kullanılmıyor.");
must(/postgres_changes/.test(html), 'Canlı güncelleme (postgres_changes) aboneliği bulunamadı.');
must(/@supabase\/supabase-js@2/.test(html), 'Supabase JS v2 kütüphanesi yüklenmiyor.');
const storageKeyUses = (html.match(/'ameliyathanePlanlamaPaperV3'/g) || []).length;
must(storageKeyUses >= 3, "Yerel kayıt anahtarı 'ameliyathanePlanlamaPaperV3' değişmiş görünüyor.");

// 2) Eşitleme ve birleştirme fonksiyonları yerinde mi?
for (const fn of ['initializeCloudBeforeApp', 'saveCloudStateNow', 'scheduleCloudSave', 'applyIncomingCloudState',
  'mergeRemoteIntoLocal', 'cloudMerge3', 'processPendingCloudUpdate', 'validCloudState']) {
  must(new RegExp(`function\\s+${fn}\\s*\\(`).test(html), `Eşitleme fonksiyonu eksik: ${fn}()`);
}
// Eski "çakışmada dur" davranışı geri gelmesin.
must(!/cloudConflict\s*=\s*true/.test(html), "cloudConflict=true geri eklenmiş: çakışmada cihaz eşitlemeyi durdurur.");

// 3) Satır içi betikler derlenebiliyor mu?
const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
must(scripts.length > 0, 'Sayfada satır içi betik bulunamadı.');
scripts.forEach((code, i) => { try { new vm.Script(code, { filename: `inline-script-${i + 1}.js` }); } catch (e) { errors.push(`Betik ${i + 1} sözdizimi hatası: ${e.message}`); } });

// 4) PWA dosyaları
must(html.includes('<script src="mobile-print.js"></script>'), 'Telefonda yazdırma betiği (mobile-print.js) sayfaya eklenmemiş.');
for (const f of ['manifest.webmanifest', 'sw.js', 'mobile-print.js', 'vendor/html2canvas-1.4.1.min.js', 'vendor/jspdf-2.5.2.umd.min.js', 'icons/icon-192.png', 'icons/icon-512.png']) {
  try { readFileSync(new URL(`../${f}`, import.meta.url)); } catch { errors.push(`Eksik dosya: ${f}`); }
}
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
must(/supabase\.co/.test(sw) && /return;/.test(sw), "sw.js Supabase isteklerini atlamıyor olabilir.");

if (errors.length) { console.error('SENKRON SÖZLEŞMESİ BOZULDU:\n - ' + errors.join('\n - ')); process.exit(1); }
console.log(`Senkron sözleşmesi tamam (${scripts.length} betik derlendi).`);
