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
- Chép toàn bài (Board 15/12 khuya, Tin tức + Hướng dẫn cộng đồng): tải trang bài CHƯA có tệp thân bài
  (tối đa SO_BAI_MOI_TOI_DA bài mỗi lượt, nghỉ giữa các yêu cầu), trích thân bài thành danh sách khối an toàn
  (đoạn, tiêu đề phụ, danh sách, ảnh + chú thích; KHÔNG lưu HTML thô), ghi thu/du-lieu/<tin|huong-dan>/<mã>.json;
  ảnh trong bài (≤8 mỗi bài, rộng ≤960, WebP ≤150KB) lưu thu/anh/tin/<mã>-<n>.webp (không commit).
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

from bs4 import BeautifulSoup, NavigableString, Tag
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

# Chép toàn bài (Board 15/12 khuya): thân bài lưu thành danh sách khối an toàn, không lưu HTML thô
THU_MUC_BAI = {TEP_TIN: "tin", TEP_HUONG_DAN: "huong-dan"}  # thu/du-lieu/<thư mục>/<mã>.json
SO_BAI_MOI_TOI_DA = 40  # số trang bài tải mỗi lượt (lần đầu ~30 tin + 8 hướng dẫn)
KHOI_TOI_DA, KHOI_CHU_TOI_DA, BAI_CHU_TOI_DA = 300, 4000, 80_000
MUC_DS_TOI_DA = 60
CHU_THICH_TOI_DA = 300
ANH_BAI_TOI_DA = 8
ANH_BAI_RONG, ANH_BAI_CAO = 960, 1600
ANH_BAI_TOI_DA_BYTE = 150 * 1024
TRUONG_BAI = ("ma", "tieu_de", "ngay", "don_vi", "lien_ket", "cap_nhat", "khoi")
_ANH_BAI = re.compile(r"^anh/tin/([0-9a-f]{12})-(\d{1,2})\.webp$")
# thẻ bỏ cả nội dung; khối có lớp/mã như quảng cáo, chia sẻ, bài liên quan
_THE_BO = {"script", "style", "iframe", "noscript", "form", "button", "input", "select", "textarea", "svg", "object",
           "embed", "video", "audio", "canvas", "template", "link", "meta", "aside", "nav", "ins", "map", "head"}
_LOP_BO = re.compile(r"quang-?cao|(^|[-_ ])ads?([-_ ]|$)|advert|banner|share|social|related|lien-?quan|comment|binh-?luan",
                     re.I)
_THE_KHOI = {"p", "div", "section", "article", "blockquote", "header", "footer", "main", "center", "picture", "dl",
             "dd", "dt", "address", "pre", "hr"}
_THE_DAM = {"strong", "b"}
_THE_NGHIENG = {"em", "i"}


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


def don_vi_bai(chu):
    """Dòng tác giả trong trang bài: chỉ nhận tên Đội/Khu vực; "Phòng CS PCCC&CNCH" (Phòng) để trống,
    trang hiển thị tên Phòng đầy đủ."""
    s = lam_sach(chu, DON_VI_TOI_DA)
    return s if re.search(r"(?<!\w)Đội(?!\w)|Khu vực \d", s) else ""


def _anh_bai(src):
    """Ảnh trong bài: chỉ nhận https://<PC07>/documents/… hoặc /image/…; khác thì None."""
    u = chi_nhan_lien_ket_pc07(src, giu_tham_so=True)
    return u if u and u.startswith((GOC + "documents/", GOC + "image/")) else None


def _bo_qua(the):
    if the.name.lower() in _THE_BO:
        return True
    dau = " ".join(the.get("class") or []) + " " + str(the.get("id") or "")
    return bool(_LOP_BO.search(dau))


def _chu(nut, toi_da=KHOI_CHU_TOI_DA):
    """Chữ trong một nút, bỏ chữ nằm trong thẻ bị loại (script, quảng cáo…)."""
    phan = []
    for s in nut.find_all(string=True):
        if not type(s) is NavigableString:  # chú thích HTML, CDATA, khai báo
            continue
        cha, bo = s.parent, False
        while cha is not None and cha is not nut:
            if _bo_qua(cha):
                bo = True
                break
            cha = cha.parent
        if not bo:
            phan.append(str(s))
    return lam_sach("".join(phan), toi_da)


class _Gom:
    """Gom thân bài thành danh sách khối an toàn (đoạn, tiêu đề phụ, danh sách, ảnh), có giới hạn."""

    def __init__(self):
        self.khoi, self.dem, self.anh_da = [], [], set()
        self.so_anh = self.tong = 0
        self.day = False

    def them(self, k):
        chu = len(k.get("chu", "")) + sum(len(x) for x in k.get("muc", []))
        if self.day or len(self.khoi) >= KHOI_TOI_DA or self.tong + chu > BAI_CHU_TOI_DA:
            self.day = True
            return False
        self.tong += chu
        self.khoi.append(k)
        return True

    def anh(self, src, chu_thich=""):
        u = _anh_bai(src)
        if not u or u in self.anh_da or self.so_anh >= ANH_BAI_TOI_DA:
            return
        self.anh_da.add(u)
        if self.them({"loai": "anh", "anh_goc": u, "chu_thich": lam_sach(chu_thich, CHU_THICH_TOI_DA)}):
            self.so_anh += 1

    def xa(self):
        """Kết thúc đoạn đang gom: đoạn nghiêng ngay sau ảnh là chú thích; đoạn đậm ngắn là tiêu đề phụ."""
        phan, self.dem = self.dem, []
        chu = lam_sach("".join(c for c, _, _ in phan), KHOI_CHU_TOI_DA)
        if not chu:
            return
        co_chu = [(d, n) for c, d, n in phan if c.strip()]
        dam = all(d for d, _ in co_chu)
        nghieng = all(n for _, n in co_chu)
        truoc = self.khoi[-1] if self.khoi else None
        if nghieng and truoc and truoc["loai"] == "anh" and not truoc["chu_thich"] and len(chu) <= CHU_THICH_TOI_DA:
            truoc["chu_thich"] = chu
        elif dam and len(chu) <= 120 and not chu.endswith((".", "…")):
            self.them({"loai": "tieu_de", "chu": chu})
        else:
            self.them({"loai": "doan", "chu": chu, "dam": dam})

    def duyet(self, nut, dam=False, nghieng=False):
        for c in nut.children:
            if type(c) is NavigableString:
                self.dem.append((str(c), dam, nghieng))
                continue
            if not isinstance(c, Tag) or _bo_qua(c):
                continue
            ten = c.name.lower()
            if ten == "img":
                self.xa()
                self.anh(c.get("src") or c.get("data-src"))
            elif ten == "br":
                self.xa()
            elif ten in ("h1", "h2", "h3", "h4", "h5", "h6"):
                self.xa()
                chu = _chu(c)
                if chu:
                    self.them({"loai": "tieu_de", "chu": chu})
            elif ten in ("ul", "ol"):
                self.xa()
                muc = [m for m in (_chu(li) for li in c.find_all("li", recursive=False)) if m][:MUC_DS_TOI_DA]
                if muc:
                    self.them({"loai": "ds", "kieu": "so" if ten == "ol" else "cham", "muc": muc})
            elif ten == "table":
                self.xa()
                for tr in c.find_all("tr"):
                    chu = " – ".join(x for x in (_chu(o) for o in tr.find_all(["td", "th"], recursive=False)) if x)
                    if chu:
                        self.them({"loai": "doan", "chu": lam_sach(chu, KHOI_CHU_TOI_DA), "dam": False})
            elif ten == "figure":
                self.xa()
                cap = c.find("figcaption")
                for i, img in enumerate(c.find_all("img")):
                    self.anh(img.get("src") or img.get("data-src"), _chu(cap, CHU_THICH_TOI_DA) if cap and i == 0 else "")
            elif ten in _THE_KHOI or ten in ("li", "figcaption", "tr", "td", "th", "tbody", "thead"):
                self.xa()
                self.duyet(c, dam, nghieng)
                self.xa()
            else:  # thẻ cùng dòng: span, a (bỏ liên kết, giữ chữ), strong, em…
                self.duyet(c, dam or ten in _THE_DAM, nghieng or ten in _THE_NGHIENG)


def trich_bai(html_trang):
    """HTML trang bài PC07 -> {"don_vi", "khoi": [...]} (khối ảnh chưa tải: anh_goc, chu_thich); không có
    phần thân bài (.journal-content-article trong <main>) thì None. Chỉ lấy ảnh đầu bài, câu dẫn, thân bài;
    bỏ vụn trang, cột bên, chân trang, script, quảng cáo, liên kết (giữ chữ). Không giữ HTML."""
    s = BeautifulSoup(html_trang or "", "html.parser")
    than = s.select_one("main .journal-content-article")
    if than is None:
        return None
    khung = than.find_parent(class_="col-lg-8") or than.find_parent("main")
    g = _Gom()
    dau = khung.select_one(".component-image img")
    if dau is not None:
        g.anh(dau.get("src"))
    dan = khung.select_one(".component-paragraph")
    if dan is not None and not any(p is than for p in dan.parents):
        g.duyet(dan)
        g.xa()
    g.duyet(than)
    g.xa()
    tg = khung.select_one(".pc07-author")
    return {"don_vi": don_vi_bai(tg.get_text(" ") if tg else ""), "khoi": g.khoi}


def chon_30_moi(ds, so=SO_TIN):
    gap, kq = set(), []
    for t in ds:
        if t["lien_ket"] not in gap:
            gap.add(t["lien_ket"])
            kq.append(t)
    kq.sort(key=lambda t: datetime.fromisoformat(t["ngay"]), reverse=True)
    return kq[:so]


# ---------- Ảnh ----------

def _mo_anh(du_lieu):
    """Mở ảnh gốc an toàn: chỉ DINH_DANG_ANH (không EPS: Pillow gọi Ghostscript); quá ANH_DIEM_TOI_DA điểm ảnh
    là lỗi (Pillow mặc định chỉ cảnh báo từ ~89 triệu, tới ~179 triệu mới dừng)."""
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            im = Image.open(io.BytesIO(du_lieu), formats=DINH_DANG_ANH)
            im.load()
            return ImageOps.exif_transpose(im).convert("RGB")
    except Exception as e:  # ảnh hỏng, quá lớn (DecompressionBomb), định dạng lạ
        raise LoiAnh(str(e)) from e


def xu_ly_anh(du_lieu):
    """Ảnh gốc (bytes) -> WebP 480×320 (cắt khung 3:2 như ô hiển thị), ≤ 60KB."""
    im = ImageOps.fit(_mo_anh(du_lieu), (RONG_ANH, CAO_ANH), Image.Resampling.LANCZOS)
    for chat_luong in (80, 70, 60, 50, 40, 30):
        b = io.BytesIO()
        im.save(b, "WEBP", quality=chat_luong, method=6)
        if b.tell() <= ANH_TOI_DA:
            return b.getvalue()
    raise LoiAnh("không thu được về ≤ 60KB")


def xu_ly_anh_bai(du_lieu):
    """Ảnh trong bài -> (WebP, rộng, cao): giữ tỉ lệ, không phóng to, rộng ≤ 960, cao ≤ 1600, ≤ 150KB
    (không đạt thì thu nhỏ dần)."""
    im = _mo_anh(du_lieu)
    im.thumbnail((ANH_BAI_RONG, ANH_BAI_CAO), Image.Resampling.LANCZOS)
    for _ in range(5):
        for chat_luong in (80, 70, 60, 50, 40):
            b = io.BytesIO()
            im.save(b, "WEBP", quality=chat_luong, method=6)
            if b.tell() <= ANH_BAI_TOI_DA_BYTE:
                return b.getvalue(), im.width, im.height
        im = im.resize((max(1, im.width * 3 // 4), max(1, im.height * 3 // 4)), Image.Resampling.LANCZOS)
    raise LoiAnh("không thu được về ≤ 150KB")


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


def _chu_sach(x, toi_da, rong_duoc=False):
    return isinstance(x, str) and (rong_duoc or x.strip() != "") and len(x) <= toi_da and lam_sach(x) == x


def _so_nguyen(x, toi_da):
    return isinstance(x, int) and not isinstance(x, bool) and 0 <= x <= toi_da


def kiem_khuon_bai(d):
    """Khuôn tệp thân bài thu/du-lieu/<tin|huong-dan>/<mã>.json. Trả danh sách lỗi (rỗng = đúng khuôn)."""
    if not isinstance(d, dict) or set(d) != set(TRUONG_BAI):
        return ["trường"]
    if not all(isinstance(d[k], str) for k in TRUONG_BAI if k != "khoi"):
        return ["kiểu"]
    loi = []
    if not _MA.match(d["ma"]):
        loi.append("ma")
    if not _chu_sach(d["tieu_de"], TIEU_DE_TOI_DA):
        loi.append("tieu_de")
    if not _ISO.match(d["ngay"]) or not _ISO.match(d["cap_nhat"]):
        loi.append("ngày")
    if not _chu_sach(d["don_vi"], DON_VI_TOI_DA, rong_duoc=True):
        loi.append("don_vi")
    if chi_nhan_lien_ket_pc07(d["lien_ket"]) != d["lien_ket"] or not d["lien_ket"].startswith(GOC + "w/"):
        loi.append("lien_ket")
    khoi = d["khoi"]
    if not isinstance(khoi, list) or not 1 <= len(khoi) <= KHOI_TOI_DA:
        return loi + ["khoi: cần 1–300 khối"]
    tong = so_anh = 0
    for i, k in enumerate(khoi):
        l = k.get("loai") if isinstance(k, dict) else None
        if l == "doan" and set(k) == {"loai", "chu", "dam"}:
            dung = _chu_sach(k["chu"], KHOI_CHU_TOI_DA) and isinstance(k["dam"], bool)
            tong += len(k["chu"]) if isinstance(k["chu"], str) else 0
        elif l == "tieu_de" and set(k) == {"loai", "chu"}:
            dung = _chu_sach(k["chu"], KHOI_CHU_TOI_DA)
            tong += len(k["chu"]) if isinstance(k["chu"], str) else 0
        elif l == "ds" and set(k) == {"loai", "kieu", "muc"}:
            dung = (k["kieu"] in ("cham", "so") and isinstance(k["muc"], list) and 1 <= len(k["muc"]) <= MUC_DS_TOI_DA
                    and all(_chu_sach(m, KHOI_CHU_TOI_DA) for m in k["muc"]))
            tong += sum(len(m) for m in k["muc"] if isinstance(m, str)) if isinstance(k["muc"], list) else 0
        elif l == "anh" and set(k) == {"loai", "anh", "anh_goc", "chu_thich", "rong", "cao"}:
            m = _ANH_BAI.match(k["anh"]) if isinstance(k["anh"], str) else None
            dung = (bool(m) and m.group(1) == d["ma"] and isinstance(k["anh_goc"], str)
                    and _anh_bai(k["anh_goc"]) == k["anh_goc"] and _chu_sach(k["chu_thich"], CHU_THICH_TOI_DA, True)
                    and _so_nguyen(k["rong"], ANH_BAI_RONG) and _so_nguyen(k["cao"], ANH_BAI_CAO))
            so_anh += 1
        else:
            dung = False
        if not dung:
            loi.append(f"khoi[{i}]")
    if tong > BAI_CHU_TOI_DA or so_anh > ANH_BAI_TOI_DA:
        loi.append("bài quá dài hoặc quá nhiều ảnh")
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


def _ghi_json(tep, d):
    tam = tep.with_suffix(".tam")
    tam.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    os.replace(tam, tep)


def _doc_bai(tep):
    try:
        d = json.loads(tep.read_text(encoding="utf-8"))
        return d if not kiem_khuon_bai(d) else None
    except (OSError, ValueError):
        return None


def _anh_than_bai(thu_anh, k, tai_anh, nghi):
    """Ảnh trong bài: đã có thì đọc cỡ; chưa có thì tải từ anh_goc. Trả (rộng, cao) hoặc None khi lỗi."""
    f = thu_anh / Path(k["anh"]).name
    try:
        if f.exists():
            with Image.open(f) as im:
                return im.width, im.height
        if nghi:
            time.sleep(nghi)
        webp, rong, cao = xu_ly_anh_bai(tai_anh(k["anh_goc"]))
        tam = f.with_suffix(".tam")
        tam.write_bytes(webp)
        os.replace(tam, f)
        return rong, cao
    except Exception as e:
        log(f"ảnh {f.name}: bỏ qua ({e})")
        return None


def _tai_bai(t, tai_trang, tai_anh, thu_anh, nghi, bay_gio):
    """Tải trang bài (chỉ /w/ của PC07), trích thân bài, tải ảnh trong bài; lỗi hoặc sai khuôn thì None."""
    if not t["lien_ket"].startswith(GOC + "w/"):
        return None
    try:
        if nghi:
            time.sleep(nghi)
        tb = trich_bai(tai_trang(t["lien_ket"]))
    except Exception as e:
        log(f"bài {t['ma']}: lỗi tải/đọc ({e})")
        return None
    if not tb or not tb["khoi"]:
        log(f"bài {t['ma']}: không thấy thân bài (trang bài đổi khuôn?)")
        return None
    khoi, n = [], 0
    for k in tb["khoi"]:
        if k["loai"] == "anh":
            n += 1
            k = {"loai": "anh", "anh": f"anh/tin/{t['ma']}-{n}.webp", "anh_goc": k["anh_goc"],
                 "chu_thich": k["chu_thich"], "rong": 0, "cao": 0}
            co = _anh_than_bai(thu_anh, k, tai_anh, nghi)
            if co:
                k["rong"], k["cao"] = co
        khoi.append(k)
    b = {"ma": t["ma"], "tieu_de": t["tieu_de"], "ngay": t["ngay"], "don_vi": tb["don_vi"],
         "lien_ket": t["lien_ket"], "cap_nhat": bay_gio.isoformat(), "khoi": khoi}
    loi = kiem_khuon_bai(b)
    if loi:
        log(f"bài {t['ma']}: sai khuôn — bỏ qua:", "; ".join(loi[:10]))
        return None
    return b


def chep_bai(kho, theo_muc, tai_trang, tai_anh, nghi, bay_gio):
    """Chép toàn bài (Board 15/12 khuya). theo_muc: [(thư mục, danh sách tin)]. Chỉ tải bài CHƯA có tệp thân bài
    (bài có ở cả hai danh sách tải một lần), tối đa SO_BAI_MOI_TOI_DA bài mỗi lượt; xoá tệp thân bài của bài đã
    rơi khỏi danh sách; tải ảnh trong bài còn thiếu. Trả tập tên ảnh thân bài cần giữ."""
    thu_anh = kho / "thu" / "anh" / "tin"
    con, da, giu, loi = SO_BAI_MOI_TOI_DA, {}, set(), 0
    for muc, ds in theo_muc:
        thu = kho / "thu" / "du-lieu" / muc
        thu.mkdir(parents=True, exist_ok=True)
        ma_ds = {t["ma"] for t in ds}
        for f in thu.glob("*.json"):
            if f.stem not in ma_ds:
                f.unlink()
    for muc, ds in theo_muc:
        thu = kho / "thu" / "du-lieu" / muc
        for t in ds:
            f = thu / f"{t['ma']}.json"
            b = _doc_bai(f)
            if b is None:
                b = da.get(t["ma"])
                if b is None and con > 0:
                    con -= 1
                    b = _tai_bai(t, tai_trang, tai_anh, thu_anh, nghi, bay_gio)
                    loi += b is None
                if b is not None:
                    _ghi_json(f, b)
                    log(f"Đã chép bài {muc}/{t['ma']}.json")
            else:  # bài đã có: chỉ tải ảnh còn thiếu (vd. bộ đệm ảnh của workflow trống)
                doi = False
                for k in b["khoi"]:
                    if k["loai"] == "anh":
                        co = _anh_than_bai(thu_anh, k, tai_anh, nghi)
                        # lần chép đầu tải ảnh lỗi thì cỡ còn 0: tải được rồi thì ghi lại cỡ (tránh nhảy bố cục)
                        if co and (k.get("rong"), k.get("cao")) != co and not (k.get("rong") or k.get("cao")):
                            k["rong"], k["cao"] = co
                            doi = True
                if doi:
                    _ghi_json(f, b)
                    log(f"Đã ghi cỡ ảnh cho bài {muc}/{t['ma']}.json")
            if b is None:
                continue
            da[t["ma"]] = b
            giu |= {Path(k["anh"]).name for k in b["khoi"] if k["loai"] == "anh"}
    thieu = sum(1 for _, ds in theo_muc for t in ds if t["ma"] not in da)
    if loi:
        canh_bao(f"{loi} bài chưa chép được (lỗi tải hoặc trang bài đổi khuôn)")
    if thieu:
        log(f"Còn {thieu} bài chưa có thân bài (lượt sau tải tiếp)")
    return giu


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
    # ảnh trong thân bài (tệp thân bài đúng khuôn)
    anh_bai = [k for muc in THU_MUC_BAI.values() for f in sorted((kho / "thu" / "du-lieu" / muc).glob("*.json"))
               for b in [_doc_bai(f)] if b for k in b["khoi"] if k["loai"] == "anh"]
    gap, du_bai = set(), 0
    for k in anh_bai:
        if k["anh"] not in gap:
            gap.add(k["anh"])
            du_bai += _anh_than_bai(thu_anh, k, tai_anh, nghi) is not None
    log(f"--chi-anh: có {du_bai}/{len(gap)} ảnh trong bài")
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

    # Chép toàn bài (Tin tức + Hướng dẫn cộng đồng): chỉ bài mới; lỗi không làm hỏng lượt tin
    theo_muc = [(THU_MUC_BAI[TEP_TIN], tin)] + ([(THU_MUC_BAI[TEP_HUONG_DAN], hd["tin"])] if hd else [])
    giu = chep_bai(kho, theo_muc, tai_trang, tai_anh, nghi, bay_gio)
    giu |= {f"{t['ma']}.webp" for t in tin + (hd["tin"] if hd else []) if t["anh"]}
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
