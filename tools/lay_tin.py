"""Lấy tin từ trang Phòng Cảnh sát PCCC và CNCH – Công an TP.HCM cho trang thử (thu/).

Chạy: python tools/lay_tin.py   (GitHub Actions chạy 4 lần/ngày, xem .github/workflows/lay-tin.yml)
      python tools/lay_tin.py --chi-anh   (chỉ tải ảnh còn thiếu theo tin.json đã có; xem thử cục bộ,
                                           hoặc workflow dùng khi lấy tin lỗi)

- Đọc trang danh sách các chuyên mục (HTML render sẵn), mỗi tin là một div.card.
- Chỉ nhận liên kết bắt đầu bằng GOC; bỏ mọi thẻ HTML, cắt độ dài.
- Ảnh đại diện tải về máy chạy, cắt khung 3:2 rộng 480px, WebP ≤ 60KB, lưu thu/anh/tin/<mã>.webp.
  Trình duyệt người dân chỉ tải ảnh từ trang mình, không bao giờ từ trang PC07.
- Ảnh KHÔNG commit vào Git (thu/anh/tin/ trong .gitignore; kho công khai, không tích ảnh trong lịch sử):
  workflow tải lại mỗi lượt rồi triển khai GitHub Pages bằng artifact. tin.json ghi anh_goc (địa chỉ ảnh
  trên trang PC07) để --chi-anh tải lại được; trình duyệt không dùng anh_goc.
- Giữ 30 tin mới nhất, xoá ảnh của tin ngoài 30 tin đó (ảnh còn dùng ở huong-dan.json thì giữ).
- Hướng dẫn cộng đồng (Board 15/12): bài của chuyên mục huong-dan-cong-dong (đã tải trong lượt, không tải
  thêm trang) ghi riêng thu/du-lieu/huong-dan.json cùng khuôn với tin.json; gộp bài cũ đã có trong tệp, giữ
  tối đa 30 bài mới nhất; tin.json giữ như cũ.
  Chuyên mục này lỗi hoặc ra 0 bài: giữ huong-dan.json cũ (và ảnh của nó), chỉ cảnh báo vàng.
- Ra 0 tin hoặc dữ liệu sai khuôn: giữ nguyên tin.json cũ, thoát mã khác 0 (workflow báo lỗi).
- Danh sách tin không đổi: không ghi lại tệp (không tạo commit thừa).
"""
from __future__ import annotations

import argparse
import hashlib
import html
import io
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import warnings
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote, urljoin, urlsplit

from bs4 import BeautifulSoup
from PIL import Image, ImageOps

GOC = "https://pccc-congan.hochiminhcity.gov.vn/"
MAY_CHU = "pccc-congan.hochiminhcity.gov.vn"
TEN_NGUON = "Phòng Cảnh sát PCCC và CNCH – Công an TP.HCM"
CHUYEN_MUC = [
    "luc-luong-canh-sat-pccc-va-cnch",
    "huong-dan-cong-dong",
    "luc-luong-pccc-va-cnch-co-so",
    "luc-luong-pccc-va-cnch-chuyen-nganh",
    "tin-tuc",
]
SO_TIN = 30
CM_HUONG_DAN = "huong-dan-cong-dong"
SO_HUONG_DAN = 30
TEP_TIN, TEP_HUONG_DAN = "tin.json", "huong-dan.json"
RONG_ANH, CAO_ANH = 480, 320
ANH_TOI_DA = 60 * 1024
DINH_DANG_ANH = ("JPEG", "PNG", "WEBP", "GIF")
ANH_DIEM_TOI_DA = 40_000_000
Image.MAX_IMAGE_PIXELS = ANH_DIEM_TOI_DA
TIEU_DE_TOI_DA, DON_VI_TOI_DA, TOM_TAT_TOI_DA = 200, 120, 160
NGUOI_DUNG = "tro-ly-ai-pccc-lay-tin (trang thu nghiem cong dong; 4 lan/ngay)"
VN = timezone(timedelta(hours=7))
TRUONG = ("ma", "tieu_de", "ngay", "don_vi", "tom_tat", "lien_ket", "anh", "anh_goc", "khu_vuc_24")

_THE = re.compile(r"<[^>]*>")
_KY_TU_AN = re.compile("[\x00-\x08\x0b\x0c\x0e-\x1f\x7f​-‏  ‪-‮⁠-⁩﻿]")
_NGAY_TRUOC = re.compile(r"(\d{1,2})/(\d{1,2})/(\d{4})\s+(\d{1,2}):(\d{2})")
_GIO_TRUOC = re.compile(r"(\d{1,2}):(\d{2})\s+(\d{1,2})/(\d{1,2})/(\d{4})")
_ISO = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+07:00$")
_MA = re.compile(r"^[0-9a-f]{12}$")
_KV24 = re.compile(r"Khu vực 24(?!\d)")
_KV24_CHU = re.compile(r"Khu vực 24(?!\d)|(?<![0-9A-Za-z])KV24(?!\d)")


class LoiAnh(Exception):
    """Ảnh hỏng hoặc không thu được về ≤ 60KB."""


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def canh_bao(chu):
    """Dòng ::warning:: để GitHub Actions gắn cảnh báo vàng (lượt chạy vẫn xanh)."""
    print(f"::warning::{chu}", flush=True)


# ---------- Làm sạch, lọc ----------

def lam_sach(s, toi_da=None):
    """Bỏ thẻ HTML (kể cả thẻ lộ ra sau khi giải mã &lt;…&gt;), ký tự ẩn, gộp khoảng trắng, cắt độ dài."""
    if not s:
        return ""
    s = str(s)
    for _ in range(3):
        moi = _THE.sub("", html.unescape(s))
        if moi == s:
            break
        s = moi
    s = _KY_TU_AN.sub("", s)
    s = re.sub(r"\s+", " ", s).strip()
    if toi_da and len(s) > toi_da:
        cat = s[: toi_da - 1]
        dau_cach = cat.rfind(" ")
        if dau_cach > toi_da * 0.6:
            cat = cat[:dau_cach]
        s = cat.rstrip(" ,.;:–-") + "…"
    return s


def chi_nhan_lien_ket_pc07(href, giu_tham_so=False):
    """Trả liên kết tuyệt đối https://pccc-congan.hochiminhcity.gov.vn/…, bỏ #, bỏ ?redirect=…; khác thì None."""
    if not href:
        return None
    href = html.unescape(str(href)).strip()
    if not href or any(c in href for c in "\"'<>\\ \t\r\n"):
        return None
    try:
        p = urlsplit(urljoin(GOC, href))
    except ValueError:
        return None
    if p.scheme != "https" or p.netloc != MAY_CHU:
        return None
    duong = quote(p.path or "/", safe="/%:@-._~!$&'()*+,;=")
    u = f"https://{MAY_CHU}{duong}"
    if giu_tham_so and p.query:
        u += "?" + quote(p.query, safe="=&%-._~")
    return u if u.startswith(GOC) else None


def doc_ngay(s):
    s = lam_sach(s)
    m = _NGAY_TRUOC.fullmatch(s)
    if m:
        d, th, n, g, ph = m.groups()
    else:
        m = _GIO_TRUOC.fullmatch(s)
        if not m:
            return None
        g, ph, d, th, n = m.groups()
    try:
        return datetime(int(n), int(th), int(d), int(g), int(ph), tzinfo=VN)
    except ValueError:
        return None


def la_kv24(don_vi, tieu_de, tom_tat):
    """Tin của Khu vực 24: theo ô đơn vị; ô đơn vị rỗng thì dò "Khu vực 24"/"KV24" trong tiêu đề, tóm tắt."""
    if don_vi:
        return bool(_KV24.search(don_vi))
    return bool(_KV24_CHU.search(f"{tieu_de} {tom_tat}"))


def ma_tin(lien_ket):
    return hashlib.sha1(lien_ket.encode("utf-8")).hexdigest()[:12]


def phan_tich(html_trang):
    """HTML trang chuyên mục -> danh sách tin (dict) đã làm sạch. Thẻ thiếu tiêu đề/liên kết/ngày bị bỏ."""
    s = BeautifulSoup(html_trang or "", "html.parser")
    ds, da_co = [], set()
    for the in s.select("div.card"):
        a = the.select_one("h3.title-clamp a")
        tieu_de = lam_sach(a.get_text(" ") if a else "", TIEU_DE_TOI_DA)
        if not tieu_de:
            continue
        lien_ket = chi_nhan_lien_ket_pc07(a.get("href"))
        if not lien_ket or not lien_ket.startswith(GOC + "w/") or lien_ket in da_co:
            continue
        ngay, don_vi = None, ""
        for sm in the.select("small"):
            chu = sm.get_text(" ")
            d = doc_ngay(chu)
            if d and ngay is None:
                ngay = d
            elif not d and not don_vi:
                don_vi = lam_sach(chu, DON_VI_TOI_DA)
        if ngay is None:
            continue
        anh_goc = ""
        img = the.select_one("img[src]")
        if img:
            u = chi_nhan_lien_ket_pc07(img.get("src"), giu_tham_so=True)
            if u and u.startswith(GOC + "image/"):
                anh_goc = u
        mo_ta = the.select_one(".desc-clamp")
        tom_tat = lam_sach(mo_ta.get_text(" ") if mo_ta else "", TOM_TAT_TOI_DA)
        da_co.add(lien_ket)
        ds.append({
            "ma": ma_tin(lien_ket),
            "tieu_de": tieu_de,
            "ngay": ngay.isoformat(),
            "don_vi": don_vi,
            "tom_tat": tom_tat,
            "lien_ket": lien_ket,
            "anh_goc": anh_goc,
            "khu_vuc_24": la_kv24(don_vi, tieu_de, tom_tat),
        })
    return ds


def chon_30_moi(ds, so=SO_TIN):
    gap, kq = set(), []
    for t in ds:
        if t["lien_ket"] not in gap:
            gap.add(t["lien_ket"])
            kq.append(t)
    kq.sort(key=lambda t: datetime.fromisoformat(t["ngay"]), reverse=True)
    return kq[:so]


# ---------- Ảnh ----------

def xu_ly_anh(du_lieu):
    """Ảnh gốc (bytes) -> WebP 480×320 (cắt khung 3:2 như ô hiển thị), ≤ 60KB.

    Chỉ nhận DINH_DANG_ANH (không EPS: Pillow gọi Ghostscript); quá ANH_DIEM_TOI_DA điểm ảnh là lỗi
    (Pillow mặc định chỉ cảnh báo từ ~89 triệu, tới ~179 triệu mới dừng)."""
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            im = Image.open(io.BytesIO(du_lieu), formats=DINH_DANG_ANH)
            im.load()
            im = ImageOps.exif_transpose(im).convert("RGB")
            im = ImageOps.fit(im, (RONG_ANH, CAO_ANH), Image.Resampling.LANCZOS)
    except Exception as e:  # ảnh hỏng, quá lớn (DecompressionBomb), định dạng lạ
        raise LoiAnh(str(e)) from e
    for chat_luong in (80, 70, 60, 50, 40, 30):
        b = io.BytesIO()
        im.save(b, "WEBP", quality=chat_luong, method=6)
        if b.tell() <= ANH_TOI_DA:
            return b.getvalue()
    raise LoiAnh("không thu được về ≤ 60KB")


# ---------- Lược đồ tin.json ----------

def kiem_khuon(d):
    """Trả danh sách lỗi (rỗng = đúng khuôn)."""
    loi = []
    if not isinstance(d, dict):
        return ["không phải đối tượng"]
    if not isinstance(d.get("cap_nhat"), str) or not _ISO.match(d["cap_nhat"]):
        loi.append("cap_nhat")
    n = d.get("nguon")
    if not isinstance(n, dict) or not isinstance(n.get("ten"), str) or not n["ten"].strip() or n.get("trang") != GOC:
        loi.append("nguon")
    ds = d.get("tin")
    if not isinstance(ds, list) or not 1 <= len(ds) <= SO_TIN:
        return loi + ["tin: cần 1–30 tin"]
    ma_da_co = set()
    for i, t in enumerate(ds):
        if not isinstance(t, dict) or set(t) != set(TRUONG):
            loi.append(f"tin[{i}]: trường")
            continue
        chuoi = all(isinstance(t[k], str) for k in TRUONG if k != "khu_vuc_24")
        if not chuoi or not isinstance(t["khu_vuc_24"], bool):
            loi.append(f"tin[{i}]: kiểu")
            continue
        if not _MA.match(t["ma"]) or t["ma"] in ma_da_co:
            loi.append(f"tin[{i}]: ma")
        ma_da_co.add(t["ma"])
        if not t["tieu_de"].strip() or len(t["tieu_de"]) > TIEU_DE_TOI_DA or lam_sach(t["tieu_de"]) != t["tieu_de"]:
            loi.append(f"tin[{i}]: tieu_de")
        if not _ISO.match(t["ngay"]):
            loi.append(f"tin[{i}]: ngay")
        if len(t["don_vi"]) > DON_VI_TOI_DA or len(t["tom_tat"]) > TOM_TAT_TOI_DA:
            loi.append(f"tin[{i}]: độ dài")
        if chi_nhan_lien_ket_pc07(t["lien_ket"]) != t["lien_ket"] or not t["lien_ket"].startswith(GOC + "w/"):
            loi.append(f"tin[{i}]: lien_ket")
        if t["anh"] not in ("", f"anh/tin/{t['ma']}.webp"):
            loi.append(f"tin[{i}]: anh")
        if t["anh_goc"] and (chi_nhan_lien_ket_pc07(t["anh_goc"], giu_tham_so=True) != t["anh_goc"]
                             or not t["anh_goc"].startswith(GOC + "image/")):
            loi.append(f"tin[{i}]: anh_goc")
        if t["khu_vuc_24"] != la_kv24(t["don_vi"], t["tieu_de"], t["tom_tat"]):
            loi.append(f"tin[{i}]: khu_vuc_24")
    return loi


# ---------- Chạy ----------

def _doc_cu(tep):
    try:
        d = json.loads(tep.read_text(encoding="utf-8"))
        return d if not kiem_khuon(d) else None
    except (OSError, ValueError):
        return None


def _co_anh(thu_anh, t, tai_anh, nghi):
    """Ảnh <mã>.webp đã có, hoặc tải từ anh_goc thành công -> True. Lỗi thì ghi nhật ký, trả False."""
    f = thu_anh / f"{t['ma']}.webp"
    if f.exists():
        return True
    if not t["anh_goc"]:
        return False
    try:
        if nghi:
            time.sleep(nghi)
        webp = xu_ly_anh(tai_anh(t["anh_goc"]))
        tam = f.with_suffix(".tam")
        tam.write_bytes(webp)
        os.replace(tam, f)
        return True
    except Exception as e:
        log(f"ảnh {t['ma']}: bỏ qua ({e})")
        return False


def chi_anh(kho, tai_anh, nghi=2.0):
    """--chi-anh: tải ảnh còn thiếu theo tin.json (và huong-dan.json nếu có) ĐÃ CÓ (ảnh không nằm trong Git),
    không đọc trang tin, không ghi tệp JSON. Dùng khi lấy tin lỗi để trang triển khai vẫn có ảnh.
    tin.json sai khuôn (vd. anh_goc ngoài trang PC07) hoặc không có: không tải gì, thoát mã khác 0.
    huong-dan.json sai khuôn: bỏ qua tệp đó (cảnh báo), vẫn tải ảnh theo tin.json."""
    kho = Path(kho)
    d = _doc_cu(kho / "thu" / "du-lieu" / TEP_TIN)
    if d is None:
        log("LỖI: không có tin.json đúng khuôn — không tải ảnh")
        return 3
    thu_anh = kho / "thu" / "anh" / "tin"
    thu_anh.mkdir(parents=True, exist_ok=True)
    can = [t for t in d["tin"] if t["anh"]]
    f_hd = kho / "thu" / "du-lieu" / TEP_HUONG_DAN
    hd = _doc_cu(f_hd)
    if hd is not None:
        gap = {t["ma"] for t in can}
        can += [t for t in hd["tin"] if t["anh"] and t["ma"] not in gap]
    elif f_hd.exists():
        canh_bao("huong-dan.json sai khuôn — bỏ qua ảnh hướng dẫn")
    du = sum(_co_anh(thu_anh, t, tai_anh, nghi) for t in can)
    log(f"--chi-anh: có {du}/{len(can)} ảnh")
    return 0


def _kem_anh(chon, thu_anh, tai_anh, nghi):
    kq = []
    for t in chon:
        co = _co_anh(thu_anh, t, tai_anh, nghi)
        kq.append({k: (f"anh/tin/{t['ma']}.webp" if co else "") if k == "anh" else t[k] for k in TRUONG})
    return kq


def _ghi_neu_doi(tep, ra, ten):
    """Danh sách không đổi thì không ghi (không tạo commit thừa)."""
    cu = _doc_cu(tep)
    if cu is not None and cu["tin"] == ra["tin"]:
        log(f"{tep.name}: danh sách {ten} không đổi — không ghi lại")
        return
    tam = tep.with_suffix(".tam")
    tam.write_text(json.dumps(ra, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    os.replace(tam, tep)
    log(f"Đã ghi {tep.name}: {len(ra['tin'])} {ten}, {sum(1 for t in ra['tin'] if t['anh'])} ảnh")


def chay(kho, tai_trang, tai_anh, bay_gio=None, nghi=2.0):
    kho = Path(kho)
    tep = kho / "thu" / "du-lieu" / TEP_TIN
    thu_anh = kho / "thu" / "anh" / "tin"
    bay_gio = (bay_gio or datetime.now(VN)).astimezone(VN).replace(microsecond=0)

    ds, huong_dan = [], []
    for i, cm in enumerate(CHUYEN_MUC):
        if i and nghi:
            time.sleep(nghi)
        try:
            moi = phan_tich(tai_trang(GOC + cm))
            log(f"{cm}: {len(moi)} tin")
            if not moi:
                canh_bao(f"{cm}: ra 0 tin (trang PC07 đổi khuôn?)")
            ds += moi
            if cm == CM_HUONG_DAN:
                huong_dan = moi
        except Exception as e:
            log(f"{cm}: lỗi tải/đọc: {e}")
            canh_bao(f"{cm}: lỗi tải/đọc")
    chon = chon_30_moi(ds)
    if not chon:
        log("LỖI: ra 0 tin (trang PC07 đổi khuôn hoặc mất mạng) — giữ nguyên tin.json cũ")
        return 2

    thu_anh.mkdir(parents=True, exist_ok=True)
    tin = _kem_anh(chon, thu_anh, tai_anh, nghi)
    ra = {"cap_nhat": bay_gio.isoformat(), "nguon": {"ten": TEN_NGUON, "trang": GOC}, "tin": tin}
    loi = kiem_khuon(ra)
    if loi:
        log("LỖI: dữ liệu sai khuôn — giữ nguyên tin.json cũ:", "; ".join(loi[:10]))
        return 3
    _ghi_neu_doi(tep, ra, "tin")

    # Hướng dẫn cộng đồng: lỗi thì giữ tệp cũ, không làm hỏng lượt tin
    tep_hd = kho / "thu" / "du-lieu" / TEP_HUONG_DAN
    hd = None
    # trang chuyên mục chỉ hiện vài bài mới nhất: gộp bài cũ của huong-dan.json, giữ SO_HUONG_DAN bài mới nhất
    hd_cu = _doc_cu(tep_hd)
    chon_hd = chon_30_moi(huong_dan + (hd_cu["tin"] if hd_cu and huong_dan else []), SO_HUONG_DAN)
    if chon_hd:
        ra_hd = {"cap_nhat": ra["cap_nhat"], "nguon": ra["nguon"], "tin": _kem_anh(chon_hd, thu_anh, tai_anh, nghi)}
        loi = kiem_khuon(ra_hd)
        if loi:
            canh_bao("huong-dan.json sai khuôn — giữ tệp cũ")
            log("huong-dan.json sai khuôn:", "; ".join(loi[:10]))
        else:
            _ghi_neu_doi(tep_hd, ra_hd, "bài hướng dẫn")
            hd = ra_hd
    if hd is None:
        hd = hd_cu  # giữ tệp cũ (nếu có) và ảnh của nó

    giu = {f"{t['ma']}.webp" for t in tin + (hd["tin"] if hd else []) if t["anh"]}
    for f in thu_anh.glob("*.webp"):
        if f.name not in giu:
            f.unlink()
    return 0


# ---------- Tải thật (lịch sự: 1 yêu cầu một lúc, nghỉ giữa các yêu cầu, giới hạn cỡ) ----------

def tao_bo_mo(goc=GOC):
    """Bộ mở URL từ chối chuyển hướng ra ngoài gốc TRƯỚC khi gửi yêu cầu tới đích mới
    (urlopen mặc định tự đi theo chuyển hướng sang mọi host, kể cả http://, địa chỉ nội bộ)."""

    class ChanChuyenHuong(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            if not newurl.startswith(goc):
                raise urllib.error.HTTPError(newurl, code, "chuyển hướng ra ngoài trang PC07", headers, fp)
            return super().redirect_request(req, fp, code, msg, headers, newurl)

    return urllib.request.build_opener(ChanChuyenHuong)


_BO_MO = tao_bo_mo()


def _tai(url, loai, toi_da):
    if not url.startswith(GOC):
        raise ValueError("chỉ tải từ trang PC07")
    rq = urllib.request.Request(url, headers={"User-Agent": NGUOI_DUNG, "Accept": loai + ",*/*;q=0.1"})
    with _BO_MO.open(rq, timeout=30) as r:
        if r.status != 200:
            raise OSError(f"HTTP {r.status}")
        if not r.geturl().startswith(GOC):
            raise OSError("bị chuyển hướng ra ngoài trang PC07")
        kieu = r.headers.get("Content-Type", "")
        if not kieu.startswith(loai.split("/")[0]):
            raise OSError(f"kiểu nội dung lạ: {kieu}")
        b = r.read(toi_da + 1)
        if len(b) > toi_da:
            raise OSError("tệp quá lớn")
        return b


def tai_trang_that(url):
    return _tai(url, "text/html", 4 * 1024 * 1024).decode("utf-8", errors="replace")


def tai_anh_that(url):
    return _tai(url, "image/*", 8 * 1024 * 1024)


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--kho", default=str(Path(__file__).resolve().parents[1]))
    p.add_argument("--nghi", type=float, default=2.0, help="giây nghỉ giữa các yêu cầu")
    p.add_argument("--chi-anh", action="store_true",
                   help="chỉ tải ảnh còn thiếu theo tin.json đã có (không lấy tin, không ghi tin.json)")
    a = p.parse_args(argv)
    if a.chi_anh:
        return chi_anh(a.kho, tai_anh_that, nghi=a.nghi)
    return chay(a.kho, tai_trang_that, tai_anh_that, nghi=a.nghi)


if __name__ == "__main__":
    sys.exit(main())
