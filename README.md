# 3D Türk Tombalası — Aile Yılbaşı Masası

Ailenizle birlikte herkesin kendi telefonundan bağlanıp oynayabileceği, Three.js (`@react-three/fiber`) + Firebase (Cloud Firestore + Anonim Auth) destekli, mobil öncelikli 3 boyutlu klasik Türk Tombalası uygulaması.

## Özellikler
- **3D Sıcak Yılbaşı Masası:** Ceviz ahşap masa dokusu, kadife örtü, yılbaşı süsleri, çift katmanlı mum alevleri, dönen pirinç tombala küresi, çuha taş tablası ve yedek pul kasesi.
- **3D Animasyonlar:** Küreden fırlayıp kameraya yakınlaşarak dönen ve tablaya yerleşen ahşap tombala taşları, kabartmalı 4 renk (kırmızı, mavi, yeşil, sarı) tombala kartları, havadan sekerek düşen 3D pullar ve 3D konfeti kutlaması.
- **Oto Pul & Kart Seçici:** Unutulan çekilmiş sayıları otomatik kapatma ("Oto Pul") ve masadaki kart destesinden kendi şanslı kartını seçme.
- **Web Audio + Türkçe Sesli Okuma:** Harici ses dosyası olmadan üretilen ahşap taş tıkırtısı, küre sesi, Çinko/Tombala kutlama fanfarı ve açılıp kapatılabilir `tr-TR` sesli sayı okuma.
- **Klasik 1–90 Kuralları & Otomatik Doğrulama:** Hatalı işaretlemeleri ve erken 1. Çinko / 2. Çinko / TOMBALA ilanlarını otomatik engeller.
- **Çok Oyunculu (Firebase Firestore):** 4 haneli oda kodu ve tek tıkla davet linki (`?oda=XXXX`) paylaşımı, yönetici otomatik çekiliş (3/5/8 sn), 1–90 çekiliş tablosu ve canlı oyuncu durumları.

## Hızlı Kurulum

```bash
npm install
cp .env.example .env
# .env içine Firebase web uygulamanızın VITE_FIREBASE_* değerlerini yazın
npm run dev
```

### Firebase Kurulumu
1. [Firebase Console](https://console.firebase.google.com/) üzerinde ücretsiz yeni bir proje oluşturun.
2. **Authentication → Sign-in method** ekranında **Anonymous** sağlayıcısını etkinleştirin ve **Settings → Authorized domains** altına yayın alan adınızı ekleyin.
3. **Firestore Database** oluşturun ve **Rules** sekmesine proje kök dizinindeki `firestore.rules` dosyasının içeriğini yapıştırıp **Publish** butonuna basın.
4. **Project settings → General → Your apps → Web (`</>`)** bölümünden aldığınız `firebaseConfig` değerlerini yerel `.env` dosyanıza (ve GitHub Pages için **Settings → Secrets and variables → Actions** altına `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID` olarak) ekleyin.

### GitHub Pages Yayını
- Repo ayarlarında **Settings → Pages → Source** seçeneğini **GitHub Actions** yapın.
- `main` dalına push attığınızda `.github/workflows/deploy.yml` otomatik olarak derleyip yayınlar.
