# Tebas Segar!

Game acara untuk peluncuran minuman rasa buah. Buah dan gelembung berisi botol meluncur dari air mancur di tengah panggung jus. Dua pemain memakai HP sebagai pedang air untuk membelah buah, memecahkan gelembung botol, dan menghindari landak laut. Satu ronde 60 detik, skor tertinggi menang.

## Cara main

- Layar besar membuka `index.html` dan menampilkan QR. Pemain scan QR dengan HP (halaman `play.html`).
- Pemain 1 memilih mode dari HP atau dengan mouse di layar besar.
- Di HP pilih **Sensor** (ayun HP seperti pedang; boleh dipegang mendatar seperti remote atau tegak seperti gagang pedang) atau **Usap** (geser jari di layar HP), lalu tekan **SIAP**. Game mulai sendiri begitu semua HP siap.
- Pedang hanya memotong saat diayun cukup cepat. Di mode Sensor, tekan tombol **TENGAH** untuk mengembalikan pedang ke tengah layar, dan pilih **Kepekaan pedang** (Pelan / Normal / Cepat) di HP, sebelum atau saat main.
- Tanpa HP, mouse di layar besar bisa jadi pedang P1 (tahan klik lalu sapukan). Tombol spasi = pakai skill, Esc = kembali ke menu.

## Mode

- **2 Pemain**: dua HP, satu arena bersama. Buah yang sama bisa direbut, siapa yang menebas duluan dapat poinnya.
- **Lawan CPU**: satu HP melawan pedang hijau. Tingkat Santai, Sedang, atau Jago.
- **Online**: dua layar besar di tempat berbeda, masing-masing dengan satu HP. Buat room (kode 4 huruf), Gabung dengan kode, atau Cari lawan acak. Layar pembuat room menjalankan permainan, layar lawan menampilkan kiriman darinya.

## Poin

| Benda | Kalau ditebas | Poin |
|---|---|---|
| Buah (jeruk, apel, stroberi, anggur, semangka) | Terbelah dua, cipratan jus | +5 |
| Gelembung botol air | Gelembung pecah, botol terbang ke pojok pemain | +10 |
| Gelembung Botol Rasa (pink) | Pecah dan memberi 1 skill | +20 |
| Landak laut | Pedang macet 1 detik | −15 |
| Combo 3+ benda dalam satu tebasan | Tulisan COMBO ×n | +5 per benda setelah yang kedua |

Botol tidak pernah dibelah, yang pecah hanya gelembungnya.

## Skill (dari Botol Rasa, dipakai lewat tombol SKILL di HP)

- **Hujan Buah**: air mancur menyembur deras ke sisi pemain itu selama 4 detik.
- **Pedang Jumbo**: tebasan 4× lebih lebar selama 5 detik.
- **Waktu Lambat**: semua benda melambat 4 detik dan poin pemain itu dikali 2.

## Kalibrasi sensor

Tombol **Kalibrasi sensor tebas** di HP membuka tahap kalibrasi di layar besar: tunjuk tengah, tebas ke kanan, tebas ke atas. Setiap langkah bisa diulang, dan kalibrasi bisa dilewati. Hasilnya disimpan di HP. Kalibrasi tidak wajib: arah gerakan dibaca otomatis dari sensor kemiringan HP, kalibrasi hanya memastikan arah kanan dan atas sudah benar.

## Isi

- `index.html`, `css/host.css`, `js/game.js`: layar besar (menu, lobi, HUD, hasil, online).
- `js/sim.js`: aturan game (fisika buah, tebasan, poin, combo, skill, CPU).
- `js/view.js`: tampilan 3D (Three.js).
- `play.html`: HP sebagai pedang.
- `js/p2p.js`, `js/online.js`: sambungan HP dan online lewat PeerJS (WebRTC), tanpa server sendiri.
