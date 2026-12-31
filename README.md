# 3D Türk Tombalası — Aile Yılbaşı Masası

Ailenizle birlikte herkesin kendi telefonundan bağlanıp oynayabileceği, Three.js (`@react-three/fiber`) + Firebase Realtime destekli, mobil öncelikli 3 boyutlu klasik Türk Tombalası uygulaması.

## Özellikler
- **3D Sıcak Yılbaşı Masası:** Gerçekçi ahşap masa dokusu, loş mum ışıkları, dönen pirinç tombala küresi ve masa üstü taş tablası.
- **3D Animasyonlar:** Küreden fırlayıp kameraya yakınlaşarak dönen ve tablaya yerleşen ahşap tombala taşları, kabartmalı 4 renk (kırmızı, mavi, yeşil, sarı) tombala kartları, havadan düşen 3D pullar ve 3D konfeti kutlaması.
- **Web Audio + Türkçe Sesli Okuma:** Harici ses dosyası olmadan üretilen ahşap taş tıkırtısı, küre sesi, Çinko/Tombala kutlama fanfarı ve açılıp kapatılabilir `tr-TR` sesli sayı okuma.
- **Klasik 1–90 Kuralları & Otomatik Doğrulama:** Hatalı işaretlemeleri ve erken 1. Çinko / 2. Çinko / TOMBALA ilanlarını otomatik engeller.
- **Çok Oyunculu (Firebase Realtime):** 4 haneli oda kodu ve tek tıkla davet linki paylaşımı, yönetici otomatik çekiliş (3/5/8 sn), 1–90 çekiliş tablosu ve canlı oyuncu durumları.

## Hızlı Kurulum

```bash
npm install
cp .env.example .env
# .env içine VITE_FIREBASE_* ve VITE_FIREBASE_* değerlerinizi yazın
npm run dev
```

### Firebase Kurulumu
1. [Firebase](https://supabase.com) üzerinde ücretsiz yeni bir proje oluşturun.
2. **SQL Editor** ekranında proje kök dizinindeki `firestore.rules` dosyasının içeriğini yapıştırıp **Run** butonuna basın.
3. **Project Settings → API** bölümünden `Project URL` ve `anon public` anahtarını yerel `.env` dosyanıza (ve GitHub Pages için **Settings → Secrets and variables → Actions** altına `VITE_FIREBASE_*` ve `VITE_FIREBASE_*` olarak) ekleyin.

### GitHub Pages Yayını
- Repo ayarlarında **Settings → Pages → Source** seçeneğini **GitHub Actions** yapın.
- `main` dalına push attığınızda `.github/workflows/deploy.yml` otomatik olarak derleyip yayınlar.
