import { useEffect, useState } from "react";
import "./App.css";

const API = "http://127.0.0.1:8000";

function App() {
  const [ekran, setEkran] = useState("girdi");
  const [sonuc, setSonuc] = useState(null);

  return (
    <div className="kapsayici">
      <h1>SQL Injection Tespit Sistemi</h1>

      <nav className="menu">
        <button className={ekran === "girdi" ? "aktif" : ""} onClick={() => setEkran("girdi")}>Girdi Analizi</button>
        <button className={ekran === "sonuc" ? "aktif" : ""} onClick={() => setEkran("sonuc")}>Sonuç</button>
        <button className={ekran === "performans" ? "aktif" : ""} onClick={() => setEkran("performans")}>Model Performansı</button>
        <button className={ekran === "gecmis" ? "aktif" : ""} onClick={() => setEkran("gecmis")}>Geçmiş</button>
      </nav>

      {ekran === "girdi" && (
        <GirdiEkrani
          sonucGeldi={(veri) => {
            setSonuc(veri);
            setEkran("sonuc");
          }}
        />
      )}
      {ekran === "sonuc" && <SonucEkrani sonuc={sonuc} />}
      {ekran === "performans" && <PerformansEkrani />}
      {ekran === "gecmis" && <GecmisEkrani />}
    </div>
  );
}

/* ---------- 1. Girdi Analizi ---------- */
function GirdiEkrani({ sonucGeldi }) {
  const [metin, setMetin] = useState("");
  const [hizli, setHizli] = useState(null);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [hata, setHata] = useState("");

  // Yazarken anlık kontrol (300 ms bekleyip istek atar)
  useEffect(() => {
    if (!metin.trim()) {
      setHizli(null);
      return;
    }
    const zamanlayici = setTimeout(async () => {
      try {
        const cevap = await fetch(`${API}/hizli`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ metin }),
        });
        setHizli(await cevap.json());
      } catch {
        setHizli(null);
      }
    }, 300);
    return () => clearTimeout(zamanlayici);
  }, [metin]);

  async function analizEt() {
    setHata("");
    if (!metin.trim()) {
      setHata("Lütfen bir girdi yazın.");
      return;
    }
    setYukleniyor(true);
    try {
      const cevap = await fetch(`${API}/analiz`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metin }),
      });
      if (!cevap.ok) throw new Error();
      sonucGeldi(await cevap.json());
    } catch {
      setHata("Sunucuya ulaşılamadı. Arka uç çalışıyor mu?");
    } finally {
      setYukleniyor(false);
    }
  }

  return (
    <div className="kart">
      <h2>Girdi Analizi</h2>
      <p>Kontrol etmek istediğiniz girdiyi yazın:</p>
      <textarea
        value={metin}
        onChange={(e) => setMetin(e.target.value)}
        placeholder="Örnek: 1' OR '1'='1"
        rows={5}
      />

      {hizli && (
        <div className={hizli.saldiri ? "uyari tehlike" : "uyari guvenli"}>
          {hizli.saldiri
            ? `⚠ Şüpheli girdi (seviye: ${hizli.seviye})`
            : "✓ Şu an güvenli görünüyor"}
        </div>
      )}

      <button className="ana-buton" onClick={analizEt} disabled={yukleniyor}>
        {yukleniyor ? "Analiz ediliyor..." : "Tam Analiz Yap"}
      </button>
      {hata && <p className="hata">{hata}</p>}
    </div>
  );
}

/* ---------- 2. Sonuç ---------- */
function SonucEkrani({ sonuc }) {
  if (!sonuc) {
    return (
      <div className="kart">
        <h2>Sonuç</h2>
        <p>Henüz analiz yapılmadı. Girdi Analizi ekranından bir girdi gönderin.</p>
      </div>
    );
  }

  return (
    <div className="kart">
      <h2>Sonuç</h2>
      <div className={sonuc.saldiri ? "buyuk-sonuc tehlike" : "buyuk-sonuc guvenli"}>
        {sonuc.saldiri ? "SALDIRI TESPİT EDİLDİ" : "GÜVENLİ GİRDİ"}
      </div>

      <table className="tablo">
        <tbody>
          <tr><th>Girdi</th><td><code>{sonuc.girdi}</code></td></tr>
          <tr><th>Güven</th><td>%{sonuc.guven}</td></tr>
          <tr><th>Tehlike seviyesi</th><td>{sonuc.seviye}</td></tr>
          <tr><th>Tarih</th><td>{sonuc.tarih}</td></tr>
        </tbody>
      </table>

      <h3>Şüpheli kısımlar</h3>
      {sonuc.supheli_kisimlar.length === 0 ? (
        <p>Şüpheli bir kalıp bulunmadı.</p>
      ) : (
        <ul>
          {sonuc.supheli_kisimlar.map((s) => (
            <li key={s.tur}>
              <strong>{s.tur}:</strong>{" "}
              {s.parcalar.map((p) => (
                <code key={p} className="parca">{p}</code>
              ))}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- 3. Model Performansı ---------- */
function PerformansEkrani() {
  const [veri, setVeri] = useState(null);
  const [hata, setHata] = useState("");

  useEffect(() => {
    fetch(`${API}/metrikler`)
      .then((c) => c.json())
      .then(setVeri)
      .catch(() => setHata("Metrikler alınamadı."));
  }, []);

  if (hata) return <div className="kart"><p className="hata">{hata}</p></div>;
  if (!veri) return <div className="kart"><p>Yükleniyor...</p></div>;

  const modeller = Object.entries(veri.modeller);
  const metrikAdlari = ["Accuracy", "Precision", "Recall", "F1"];

  // Değerler birbirine çok yakın, farkı görmek için grafik %97'den başlıyor
  const genislik = (deger) => Math.max(0, ((deger - 0.97) / 0.03) * 100);

  return (
    <div className="kart">
      <h2>Model Performansı</h2>

      <table className="tablo">
        <thead>
          <tr>
            <th>Model</th>
            {metrikAdlari.map((m) => <th key={m}>{m}</th>)}
            <th>Süre (sn)</th>
          </tr>
        </thead>
        <tbody>
          {modeller.map(([isim, m]) => (
            <tr key={isim} className={isim === veri.en_iyi_model ? "en-iyi" : ""}>
              <td>{isim}</td>
              {metrikAdlari.map((ad) => <td key={ad}>{(m[ad] * 100).toFixed(2)}%</td>)}
              <td>{m["Süre (sn)"].toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>F1 Skoru Karşılaştırması</h3>
      <p className="not">Not: Fark küçük olduğu için grafik %97'den başlıyor.</p>
      <div className="grafik">
        {modeller.map(([isim, m]) => (
          <div key={isim} className="grafik-satir">
            <span className="grafik-etiket">{isim}</span>
            <div className="grafik-cubuk-alan">
              <div
                className={isim === veri.en_iyi_model ? "grafik-cubuk en-iyi-cubuk" : "grafik-cubuk"}
                style={{ width: `${genislik(m.F1)}%` }}
              />
            </div>
            <span className="grafik-deger">{(m.F1 * 100).toFixed(2)}%</span>
          </div>
        ))}
      </div>

      <div className="en-iyi-kutu">
        <strong>En iyi model: {veri.en_iyi_model}</strong>
        <p>{veri.neden}</p>
      </div>
    </div>
  );
}

/* ---------- 4. Geçmiş ---------- */
function GecmisEkrani() {
  const [kayitlar, setKayitlar] = useState([]);
  const [arama, setArama] = useState("");
  const [filtre, setFiltre] = useState("hepsi");
  const [hata, setHata] = useState("");

  async function yukle() {
    const parametre = new URLSearchParams();
    if (arama) parametre.append("arama", arama);
    if (filtre !== "hepsi") parametre.append("filtre", filtre);
    try {
      const cevap = await fetch(`${API}/gecmis?${parametre}`);
      setKayitlar(await cevap.json());
      setHata("");
    } catch {
      setHata("Geçmiş alınamadı.");
    }
  }

  useEffect(() => {
    yukle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arama, filtre]);

  async function temizle() {
    if (!window.confirm("Tüm geçmiş silinecek. Emin misiniz?")) return;
    await fetch(`${API}/gecmis`, { method: "DELETE" });
    yukle();
  }

  return (
    <div className="kart">
      <h2>Geçmiş</h2>

      <div className="filtreler">
        <input
          type="text"
          placeholder="Girdilerde ara..."
          value={arama}
          onChange={(e) => setArama(e.target.value)}
        />
        <select value={filtre} onChange={(e) => setFiltre(e.target.value)}>
          <option value="hepsi">Hepsi</option>
          <option value="saldiri">Sadece saldırılar</option>
          <option value="normal">Sadece normaller</option>
        </select>
        <button className="sil-buton" onClick={temizle}>Geçmişi Temizle</button>
      </div>

      {hata && <p className="hata">{hata}</p>}

      {kayitlar.length === 0 ? (
        <p>Kayıt bulunamadı.</p>
      ) : (
        <table className="tablo">
          <thead>
            <tr><th>Tarih</th><th>Girdi</th><th>Sonuç</th><th>Güven</th><th>Seviye</th></tr>
          </thead>
          <tbody>
            {kayitlar.map((k) => (
              <tr key={k.id}>
                <td>{k.tarih}</td>
                <td><code>{k.girdi}</code></td>
                <td className={k.saldiri ? "yazi-tehlike" : "yazi-guvenli"}>
                  {k.saldiri ? "Saldırı" : "Normal"}
                </td>
                <td>%{k.guven}</td>
                <td>{k.seviye}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default App;