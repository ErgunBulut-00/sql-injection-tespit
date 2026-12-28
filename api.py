import json
import math
import re
import sqlite3
from datetime import datetime
from typing import Optional

import joblib
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# ---- Model ve metrikler ----
model = joblib.load("model/en_iyi_model.joblib")
with open("model/metrikler.json", encoding="utf-8") as f:
    metrikler = json.load(f)

# ---- Veritabanı (geçmiş) ----
VT = "gecmis.db"


def vt_baglan():
    return sqlite3.connect(VT)


with vt_baglan() as baglanti:
    baglanti.execute("""
        CREATE TABLE IF NOT EXISTS gecmis (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            girdi TEXT NOT NULL,
            saldiri INTEGER NOT NULL,
            guven REAL NOT NULL,
            seviye TEXT NOT NULL,
            tarih TEXT NOT NULL
        )
    """)

# ---- Şüpheli kalıplar ----
SUPHELI = {
    "Tırnak işareti": r"['\"]",
    "Yorum işareti": r"--|#|/\*",
    "Mantıksal ifade (OR/AND)": r"\b(or|and)\b",
    "UNION": r"\bunion\b",
    "Zaman gecikmesi": r"\b(sleep|pg_sleep|benchmark|waitfor)\b",
    "Çoklu sorgu (;)": r";",
    "Her zaman doğru koşul": r"\b(\d+)\s*=\s*\1\b",
}


def supheli_kisimlar(metin):
    bulunan = []
    for isim, kalip in SUPHELI.items():
        eslesmeler = [m.group(0) for m in re.finditer(kalip, metin, re.IGNORECASE)]
        if eslesmeler:
            bulunan.append({"tur": isim, "parcalar": sorted(set(eslesmeler))})
    return bulunan


def tahmin_et(metin):
    skor = float(model.decision_function([metin])[0])
    skor = max(min(skor, 30), -30)
    olasilik = 1 / (1 + math.exp(-skor))
    saldiri = olasilik >= 0.5
    guven = olasilik if saldiri else 1 - olasilik

    if olasilik >= 0.9:
        seviye = "Yüksek"
    elif olasilik >= 0.5:
        seviye = "Orta"
    elif olasilik >= 0.2:
        seviye = "Düşük"
    else:
        seviye = "Güvenli"

    return saldiri, round(guven * 100, 1), seviye


# ---- Uygulama ----
app = FastAPI(title="SQL Injection Tespit API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class Girdi(BaseModel):
    metin: str


def bos_mu(metin):
    if not metin.strip():
        raise HTTPException(status_code=400, detail="Girdi boş olamaz.")


@app.post("/analiz")
def analiz(girdi: Girdi):
    bos_mu(girdi.metin)
    saldiri, guven, seviye = tahmin_et(girdi.metin)
    tarih = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    with vt_baglan() as baglanti:
        baglanti.execute(
            "INSERT INTO gecmis (girdi, saldiri, guven, seviye, tarih) VALUES (?, ?, ?, ?, ?)",
            (girdi.metin, int(saldiri), guven, seviye, tarih),
        )

    return {
        "girdi": girdi.metin,
        "saldiri": saldiri,
        "guven": guven,
        "seviye": seviye,
        "supheli_kisimlar": supheli_kisimlar(girdi.metin),
        "tarih": tarih,
    }


@app.post("/hizli")
def hizli(girdi: Girdi):
    if not girdi.metin.strip():
        return {"saldiri": False, "seviye": "Güvenli"}
    saldiri, guven, seviye = tahmin_et(girdi.metin)
    return {"saldiri": saldiri, "seviye": seviye}


@app.get("/gecmis")
def gecmis(arama: Optional[str] = None, filtre: Optional[str] = None):
    sorgu = "SELECT id, girdi, saldiri, guven, seviye, tarih FROM gecmis WHERE 1=1"
    parametreler = []

    if arama:
        sorgu += " AND girdi LIKE ?"
        parametreler.append(f"%{arama}%")
    if filtre == "saldiri":
        sorgu += " AND saldiri = 1"
    elif filtre == "normal":
        sorgu += " AND saldiri = 0"

    sorgu += " ORDER BY id DESC"

    with vt_baglan() as baglanti:
        satirlar = baglanti.execute(sorgu, parametreler).fetchall()

    return [
        {"id": s[0], "girdi": s[1], "saldiri": bool(s[2]),
         "guven": s[3], "seviye": s[4], "tarih": s[5]}
        for s in satirlar
    ]


@app.delete("/gecmis")
def gecmisi_temizle():
    with vt_baglan() as baglanti:
        silinen = baglanti.execute("DELETE FROM gecmis").rowcount
    return {"silinen": silinen}


@app.get("/metrikler")
def metrik():
    return {
        "en_iyi_model": "Linear SVM",
        "neden": "En yüksek F1 ve recall değerine sahip, ayrıca en hızlı eğitilen model.",
        "modeller": metrikler,
    }