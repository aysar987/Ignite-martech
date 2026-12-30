"""Membuat DATA SIMULASI Ignite Agent: 3 kelompok x 1.000 orang yang selesai mengisi KYC.

Jalankan: python buat_data.py  ->  data_simulasi.csv dan data_simulasi.js
"""
import csv
import json
import random
from collections import Counter
from datetime import datetime, timedelta
from pathlib import Path

FOLDER = Path(__file__).parent
TAHAP = ["kyc_ditolak", "disetujui", "akun_aktif", "dana_masuk", "transaksi_pertama"]

# Jumlah orang yang MENCAPAI: selesai KYC, disetujui, akun aktif, top up, transaksi.
# Ignite Agent: Gambar 6 proposal v3. Kelompok lain: ujungnya dari Tabel 9 (kondisi awal, konservatif).
# ASUMSI TIM, tidak ada di proposal: angka akun aktif dan top up pada dua kelompok pembanding,
# serta pemakaian skenario konservatif untuk "Pengingat biasa".
TARGET = {
    "Tanpa pesan": [1000, 750, 645, 515, 443],
    "Pengingat biasa": [1000, 800, 704, 577, 512],
    "Ignite Agent": [1000, 850, 770, 655, 595],
}
# ASUMSI TIM: sebaran alasan penolakan dan izin pesan.
ALASAN = {"FOTO_SILAU": 45, "NAMA_REKENING_BEDA": 35, "SELFIE_GAGAL": 20}
IZIN_UTILITY, IZIN_MARKETING = 0.90, 0.45

# Pengguna demo di api-tiruan/engine.js, dengan tahap awal yang sama. Mereka termasuk dalam 1.000 orang
# kelompok Ignite Agent, supaya dashboard bergeser satu orang saat tahapnya diubah di demo.
DEMO = {"kyc_ditolak": "u_8841", "disetujui": "u_1027", "akun_aktif": "u_5530", "dana_masuk": "u_7712"}


def buat_baris():
    acak = random.Random(2026)
    mulai = datetime(2027, 1, 4, 8)
    baris = []
    for kelompok, capai in TARGET.items():
        for i, tahap in enumerate(TAHAP):
            # Yang berhenti di sebuah tahap = yang mencapainya dikurangi yang mencapai tahap berikutnya.
            berhenti = capai[i] - (capai[i + 1] if i + 1 < len(capai) else 0)
            for _ in range(berhenti):
                utility = acak.random() < IZIN_UTILITY
                baris.append({
                    "kelompok": kelompok,
                    "tahap": tahap,
                    "kode_alasan": acak.choices(list(ALASAN), ALASAN.values())[0] if i == 0 else "",
                    "dana_masuk": "ya" if i >= 3 else "tidak",
                    "waktu_tahap": (mulai + timedelta(minutes=acak.randrange(28 * 24 * 60))).strftime("%Y-%m-%d %H:%M"),
                    "izin_utility": "ya" if utility else "tidak",
                    "izin_marketing": "ya" if utility and acak.random() < IZIN_MARKETING else "tidak",
                    "status_aplikasi": "normal",
                })
    acak.shuffle(baris)
    # ID mulai lima angka supaya tidak bentrok dengan ID empat angka di API.
    baris = [{"id_samaran": f"u_{n}", **b} for n, b in enumerate(baris, 10001)]
    for tahap, id_demo in DEMO.items():
        b = next(b for b in baris if b["kelompok"] == "Ignite Agent" and b["tahap"] == tahap
                 and b["kode_alasan"] in ("", "NAMA_REKENING_BEDA"))
        b.update(id_samaran=id_demo, izin_utility="ya", izin_marketing="tidak")
    return baris


def periksa(baris):
    assert len({b["id_samaran"] for b in baris}) == len(baris) == 3000
    for kelompok, capai in TARGET.items():
        jumlah = Counter(b["tahap"] for b in baris if b["kelompok"] == kelompok)
        assert [sum(jumlah[t] for t in TAHAP[i:]) for i in range(5)] == capai, kelompok
    assert all((b["kode_alasan"] != "") == (b["tahap"] == "kyc_ditolak") for b in baris)


if __name__ == "__main__":
    baris = buat_baris()
    periksa(baris)
    with open(FOLDER / "data_simulasi.csv", "w", newline="", encoding="utf-8") as f:
        tulis = csv.DictWriter(f, baris[0].keys())
        tulis.writeheader()
        tulis.writerows(baris)
    # File .js diperlukan karena browser menolak membaca CSV saat dashboard dibuka langsung dari folder.
    ringkas = [[b["id_samaran"], b["kelompok"], b["tahap"], b["kode_alasan"]] for b in baris]
    (FOLDER / "data_simulasi.js").write_text("const DATA = " + json.dumps(ringkas) + ";\n", encoding="utf-8")
    print("OK:", len(baris), "baris, jumlah tiap tahap cocok dengan target")
