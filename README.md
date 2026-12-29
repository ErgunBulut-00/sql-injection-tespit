# SQL Injection Tespit Sistemi

Web uygulamalarına gelen girdilerin SQL injection saldırısı içerip içermediğini makine öğrenmesiyle tespit eden bir sistem. İnönü Üniversitesi Yazılım Mühendisliği Bölümü, Yazılım Mühendisliğinde Gelişmeler I dersi final projesi (Proje 8).

## Özellikler

- **Girdi analizi:** Yazarken anlık kontrol ve görsel uyarı, butonla tam analiz
- **Sonuç:** Saldırı var/yok, güven düzeyi, tehlike seviyesi ve şüpheli kısımlar
- **Model performansı:** Üç modelin tablo ve grafikle karşılaştırması
- **Geçmiş:** Arama, sonuca göre filtreleme ve tamamen temizleme

## Kullanılan teknolojiler

- **Veri analizi ve model:** Python, pandas, scikit-learn, Jupyter
- **Arka uç:** FastAPI, SQLite
- **Arayüz:** React, Vite

## Proje yapısı

```
veri_analizi.ipynb   Veri setinin incelenmesi ve temizlenmesi
model.ipynb          Üç modelin eğitilmesi ve karşılaştırılması
model/               Kaydedilen en iyi model ve metrikler
api.py               Arka uç servisi
arayuz/              React arayüzü
requirements.txt     Python paketleri
```

## Kurulum

Gerekenler: Python 3, Node.js 22 veya üstü, Git.

### 1. Projeyi indirme

```bash
git clone https://github.com/ErgunBulut-00/sql-injection-tespit.git
cd sql-injection-tespit
```

### 2. Arka ucu çalıştırma

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn api:app --reload
```

Ortamı etkinleştirme komutu fish kabuğunda `source .venv/bin/activate.fish`, Windows'ta `.venv\Scripts\activate` olur.

Servis `http://127.0.0.1:8000` adresinde açılır. Uç noktalar `http://127.0.0.1:8000/docs` sayfasından denenebilir.

### 3. Arayüzü çalıştırma

Arka uç açıkken ikinci bir terminalde:

```bash
cd arayuz
npm install
npm run dev
```

Arayüz `http://localhost:5173` adresinde açılır.

## Uç noktalar

| Yöntem | Adres | Görevi |
|---|---|---|
| POST | `/analiz` | Tam analiz yapar ve geçmişe kaydeder |
| POST | `/hizli` | Yazarken anlık kontrol yapar, kaydetmez |
| GET | `/gecmis` | Geçmişi listeler (`arama` ve `filtre` parametreleri) |
| DELETE | `/gecmis` | Geçmişi tamamen temizler |
| GET | `/metrikler` | Modellerin performans metriklerini verir |

## Notebook'ları yeniden çalıştırma

Eğitilmiş model repoda hazır olduğu için bu adım uygulamayı kullanmak için gerekli değildir.

Veri seti repoda yer almaz. [Kaggle - SQL Injection Dataset](https://www.kaggle.com/datasets/sajid576/sql-injection-dataset) sayfasından indirilen `Modified_SQL_Dataset.csv` dosyası, proje içinde oluşturulan `data` klasörüne konur. Ardından önce `veri_analizi.ipynb`, sonra `model.ipynb` çalıştırılır.

## Hazırlayan

Ergün Bulut