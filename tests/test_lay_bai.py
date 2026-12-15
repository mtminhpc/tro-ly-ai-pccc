"""Chép toàn bài (Board 15/12 khuya): tools/lay_tin.py tải trang bài MỚI của Tin tức + Hướng dẫn cộng đồng,
trích thân bài thành danh sách khối an toàn (không lưu HTML thô), ảnh trong bài tải về như ảnh đại diện.
Không cần mạng: bài thật đã rút gọn tests/mau/bai-huong-dan.html, mẫu độc hại tests/mau/bai-doc-hai.html."""
import io
import json
import random
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from PIL import Image

KHO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KHO / "tools"))
import lay_tin  # noqa: E402

MAU = KHO / "tests" / "mau"
GOC = "https://pccc-congan.hochiminhcity.gov.vn/"
VN = timezone(timedelta(hours=7))
BAY_GIO = datetime(2026, 12, 15, 14, 0, tzinfo=VN)


def doc_mau(ten):
    return (MAU / ten).read_text(encoding="utf-8")


def chu_cac_khoi(khoi):
    ra = []
    for k in khoi:
        ra += [k.get("chu", ""), k.get("chu_thich", "")] + list(k.get("muc", []))
    return "\n".join(ra)


# ---------- Trích thân bài ----------

def test_trich_bai_that_rut_gon():
    b = lay_tin.trich_bai(doc_mau("bai-huong-dan.html"))
    assert b is not None
    k = b["khoi"]
    # tác giả "Phòng CS PCCC&CNCH" là Phòng: để trống, trang ghi tên Phòng đầy đủ
    assert b["don_vi"] == ""
    # ảnh đầu bài, câu dẫn in đậm, rồi thân bài theo đúng thứ tự
    assert k[0] == {"loai": "anh", "anh_goc": GOC + "image/journal/article?img_id=432420&t=1796459059239", "chu_thich": ""}
    assert k[1]["loai"] == "doan" and k[1]["dam"] is True and k[1]["chu"].startswith("Nhằm chủ động phòng ngừa cháy, nổ")
    assert k[2] == {"loai": "anh", "anh_goc": GOC + "documents/d/pc07/bec69bce16579609cf4610-jpg", "chu_thich": ""}
    assert k[3] == {"loai": "doan", "chu": k[3]["chu"], "dam": False} and k[3]["chu"].startswith("Đông đảo bà con")
    assert k[4]["chu"].startswith("Điểm nhấn của chương trình")
    assert k[5]["anh_goc"] == GOC + "documents/d/pc07/67e4c5e6487fc821916e8-jpg"
    assert [x["chu"] for x in k[6:9]][1] == "Đối với cơ sở kinh doanh gas:"
    chu = chu_cac_khoi(k)
    for ngoai in ("Trang chủ", "Bài khác ở cột bên", "cot ben", "ghi rõ nguồn", "Người dân hẻm 287"):
        assert ngoai not in chu, ngoai  # vụn trang, cột bên, chân trang, tiêu đề (lấy từ danh sách)
    assert all(x.get("chu", "x").strip() for x in k), "không có đoạn rỗng"


def test_trich_bai_mau_doc_hai():
    html = doc_mau("bai-doc-hai.html").replace("<p>DAI</p>", "<p>" + "chữ dài " * 800 + "</p>")
    b = lay_tin.trich_bai(html)
    k = b["khoi"]
    assert b["don_vi"] == "Đội Chữa cháy và CNCH Khu vực 24"
    chu = chu_cac_khoi(k)
    for cam in ("than bai", "head", "noscript", "chữ svg", "Gửi", "Quảng cáo", "quảng cáo", "Chia sẻ", "<", ">",
                "Tiêu đề trong trang", "​", "‮"):
        assert cam not in chu, cam
    doan = [x["chu"] for x in k if x["loai"] == "doan"]
    assert "Đoạn có liên kết javascript và liên kết lạ giữ chữ, bỏ liên kết." in doan
    assert "Ô một – Ô hai" in doan and "Ô ba" in doan
    assert "Dòng một" in doan and "Dòng hai sau br" in doan
    assert "Kýtựẩn và khoảng trắng" in doan
    assert all(len(x) <= lay_tin.KHOI_CHU_TOI_DA for x in doan) and any(x.endswith("…") for x in doan)
    assert {"loai": "tieu_de", "chu": "Tiêu đề phụ thẻ h2"} in k
    assert {"loai": "tieu_de", "chu": "Đối với hộ gia đình:"} in k
    assert {"loai": "ds", "kieu": "cham", "muc": ["Mục chấm một", "Mục chấm hai"]} in k
    assert {"loai": "ds", "kieu": "so", "muc": ["Bước số một", "Bước số hai"]} in k
    anh = [x for x in k if x["loai"] == "anh"]
    assert len(anh) == lay_tin.ANH_BAI_TOI_DA == 8
    assert all(x["anh_goc"].startswith((GOC + "documents/", GOC + "image/")) for x in anh)
    assert anh[0] == {"loai": "anh", "anh_goc": GOC + "documents/d/pc07/hinh-mot-jpg", "chu_thich": "Chú thích trong figcaption"}
    assert anh[1]["chu_thich"] == "Chú thích nghiêng ngay sau ảnh hai"
    assert "Chú thích nghiêng ngay sau ảnh hai" not in doan
    assert [x["anh_goc"].rsplit("/", 1)[1] for x in anh[2:]] == ["a3-jpg", "a4-jpg", "a5-jpg", "a6-jpg", "a7-jpg", "a8-jpg"]
    # câu dẫn dài, in đậm: là đoạn đậm, không phải tiêu đề phụ
    assert k[0]["loai"] == "doan" and k[0]["dam"] is True


def test_trich_bai_khong_co_than_bai_thi_none():
    assert lay_tin.trich_bai("<html><body><main class='main-container'><p>x</p></main></body></html>") is None
    assert lay_tin.trich_bai("") is None


def test_trich_bai_gioi_han_so_khoi_va_tong_chu():
    than = "".join(f"<p>Đoạn số {i} " + "chữ " * 100 + "</p>" for i in range(500))
    b = lay_tin.trich_bai(f"<main class='main-container'><div class='col-lg-8'><div class='journal-content-article'>{than}</div></div></main>")
    assert len(b["khoi"]) <= lay_tin.KHOI_TOI_DA
    assert sum(len(x.get("chu", "")) for x in b["khoi"]) <= lay_tin.BAI_CHU_TOI_DA


def test_don_vi_bai():
    f = lay_tin.don_vi_bai
    assert f("Phòng CS PCCC&CNCH") == ""
    assert f("  Đội Chữa cháy và CNCH Khu vực 24 ") == "Đội Chữa cháy và CNCH Khu vực 24"
    assert f("<b>Đội</b> CC&amp;CNCH Khu vực 16") == "Đội CC&CNCH Khu vực 16"
    assert f("") == "" and f(None) == ""


# ---------- Ảnh trong bài ----------

def anh_gia(rong, cao, nhieu=False):
    if nhieu:  # trường hợp xấu nhất cho cỡ tệp nén
        im = Image.frombytes("RGB", (rong, cao), random.Random(3).randbytes(rong * cao * 3))
    else:  # ảnh chụp thường: mảng màu trơn
        im = Image.merge("RGB", [Image.linear_gradient("L").resize((rong, cao))] * 2
                         + [Image.linear_gradient("L").rotate(90).resize((rong, cao))])
    b = io.BytesIO()
    im.save(b, "JPEG", quality=95)
    return b.getvalue()


def test_xu_ly_anh_bai_nhieu_van_duoi_gioi_han_byte():
    webp, r, c = lay_tin.xu_ly_anh_bai(anh_gia(2400, 1600, nhieu=True))
    assert len(webp) <= lay_tin.ANH_BAI_TOI_DA_BYTE and r <= 960 and c <= 1600
    assert Image.open(io.BytesIO(webp)).size == (r, c)


def test_xu_ly_anh_bai_giu_ti_le_gioi_han_co():
    webp, r, c = lay_tin.xu_ly_anh_bai(anh_gia(2400, 1600))
    assert (r, c) == (960, 640) and len(webp) <= lay_tin.ANH_BAI_TOI_DA_BYTE
    im = Image.open(io.BytesIO(webp))
    assert im.format == "WEBP" and im.size == (960, 640)
    _, r, c = lay_tin.xu_ly_anh_bai(anh_gia(800, 3200))
    assert c <= 1600 and r == 400
    _, r, c = lay_tin.xu_ly_anh_bai(anh_gia(400, 300))
    assert (r, c) == (400, 300), "không phóng to ảnh nhỏ"
    with pytest.raises(lay_tin.LoiAnh):
        lay_tin.xu_ly_anh_bai(b"khong phai anh")


# ---------- Khuôn tệp thân bài ----------

def bai_dung(**o):
    d = {
        "ma": "abcdef012345", "tieu_de": "Tiêu đề", "ngay": "2026-12-05T08:21:00+07:00", "don_vi": "",
        "lien_ket": GOC + "w/bai", "cap_nhat": "2026-12-15T14:00:00+07:00",
        "khoi": [
            {"loai": "doan", "chu": "Đoạn", "dam": False},
            {"loai": "tieu_de", "chu": "Tiêu đề phụ"},
            {"loai": "ds", "kieu": "cham", "muc": ["a", "b"]},
            {"loai": "anh", "anh": "anh/tin/abcdef012345-1.webp", "anh_goc": GOC + "documents/d/pc07/x-jpg",
             "chu_thich": "", "rong": 960, "cao": 640},
        ],
    }
    d.update(o)
    return d


def test_kiem_khuon_bai():
    k = lay_tin.kiem_khuon_bai
    assert k(bai_dung()) == []
    sai = [
        bai_dung(khoi=[{"loai": "html", "chu": "<b>x</b>"}]),
        bai_dung(khoi=[{"loai": "doan", "chu": "<script>x</script>", "dam": False}]),
        bai_dung(khoi=[{"loai": "doan", "chu": "x", "dam": False, "thua": 1}]),
        bai_dung(khoi=[{"loai": "anh", "anh": "anh/tin/000000000000-1.webp", "anh_goc": GOC + "documents/x", "chu_thich": "", "rong": 1, "cao": 1}]),
        bai_dung(khoi=[{"loai": "anh", "anh": "anh/tin/abcdef012345-1.webp", "anh_goc": "https://trang-la.example.com/x.jpg", "chu_thich": "", "rong": 1, "cao": 1}]),
        bai_dung(khoi=[{"loai": "ds", "kieu": "bang", "muc": ["a"]}]),
        bai_dung(khoi=[{"loai": "doan", "chu": "x", "dam": False}] * (lay_tin.KHOI_TOI_DA + 1)),
        bai_dung(lien_ket="https://trang-la.example.com/w/x"),
        bai_dung(ma="xyz"),
        bai_dung(khoi=[]),
    ]
    for i, d in enumerate(sai):
        assert k(d), f"mẫu sai {i} phải bị bắt"
    assert k("x") and k({})


# ---------- Cả luồng: chỉ tải bài mới, lịch sự, an toàn ----------

def lam_kho(tmp_path):
    (tmp_path / "thu" / "du-lieu").mkdir(parents=True)
    (tmp_path / "thu" / "anh" / "tin").mkdir(parents=True)
    return tmp_path


DS_MAU = {
    GOC + "luc-luong-canh-sat-pccc-va-cnch": "luc-luong-canh-sat.html",
    GOC + "huong-dan-cong-dong": "huong-dan-cong-dong.html",
    GOC + "luc-luong-pccc-va-cnch-co-so": "co-so.html",
}


class TaiGia:
    """Trang danh sách từ mẫu; trang bài (/w/…) trả bài thật rút gọn; đếm yêu cầu."""

    def __init__(self):
        self.trang, self.anh = [], []

    def tai_trang(self, url):
        self.trang.append(url)
        if url in DS_MAU:
            return doc_mau(DS_MAU[url])
        if url.startswith(GOC + "w/"):
            return doc_mau("bai-huong-dan.html")
        raise OSError("không có mẫu")

    def tai_anh(self, url):
        assert url.startswith((GOC + "image/", GOC + "documents/"))
        self.anh.append(url)
        return anh_gia(1200, 800)


def doc(kho, duong):
    return json.loads((kho / "thu" / "du-lieu" / duong).read_text(encoding="utf-8"))


def test_chay_chep_than_bai_tin_va_huong_dan(tmp_path):
    kho = lam_kho(tmp_path)
    t = TaiGia()
    assert lay_tin.chay(kho, t.tai_trang, t.tai_anh, bay_gio=BAY_GIO, nghi=0) == 0
    tin, hd = doc(kho, "tin.json"), doc(kho, "huong-dan.json")
    for muc, ds in (("tin", tin["tin"]), ("huong-dan", hd["tin"])):
        for x in ds:
            b = doc(kho, f"{muc}/{x['ma']}.json")
            assert lay_tin.kiem_khuon_bai(b) == []
            assert (b["ma"], b["tieu_de"], b["ngay"], b["lien_ket"]) == (x["ma"], x["tieu_de"], x["ngay"], x["lien_ket"])
            assert b["cap_nhat"] == "2026-12-15T14:00:00+07:00"
            for a in (y for y in b["khoi"] if y["loai"] == "anh"):
                assert a["anh"].startswith(f"anh/tin/{x['ma']}-")
                f = kho / "thu" / a["anh"]
                assert f.exists() and f.stat().st_size <= lay_tin.ANH_BAI_TOI_DA_BYTE
                assert (a["rong"], a["cao"]) == (960, 640)
    bai = [u for u in t.trang if u.startswith(GOC + "w/")]
    assert len(bai) == len(set(bai)), "bài có ở cả Tin tức và Hướng dẫn chỉ tải một lần"
    assert set(bai) == {x["lien_ket"] for x in tin["tin"] + hd["tin"]}
    # không lưu HTML thô
    for f in (kho / "thu" / "du-lieu").rglob("*.json"):
        assert "<" not in f.read_text(encoding="utf-8"), f.name


def test_chay_lan_sau_khong_tai_lai_bai_da_co(tmp_path):
    kho = lam_kho(tmp_path)
    assert lay_tin.chay(kho, TaiGia().tai_trang, TaiGia().tai_anh, bay_gio=BAY_GIO, nghi=0) == 0
    truoc = {f: f.read_bytes() for f in (kho / "thu" / "du-lieu" / "tin").glob("*.json")}
    t = TaiGia()
    assert lay_tin.chay(kho, t.tai_trang, t.tai_anh, bay_gio=BAY_GIO + timedelta(hours=4), nghi=0) == 0
    assert [u for u in t.trang if u.startswith(GOC + "w/")] == []
    assert t.anh == []
    assert {f: f.read_bytes() for f in (kho / "thu" / "du-lieu" / "tin").glob("*.json")} == truoc


def test_chay_gioi_han_so_bai_moi_moi_luot_va_nghi_giua_yeu_cau(tmp_path, monkeypatch):
    kho = lam_kho(tmp_path)
    monkeypatch.setattr(lay_tin, "SO_BAI_MOI_TOI_DA", 3)
    ngu = []
    monkeypatch.setattr(lay_tin.time, "sleep", lambda s: ngu.append(s))
    t = TaiGia()
    assert lay_tin.chay(kho, t.tai_trang, t.tai_anh, bay_gio=BAY_GIO, nghi=2.5) == 0
    assert len([u for u in t.trang if u.startswith(GOC + "w/")]) == 3
    assert len(ngu) >= len(t.trang) + len(t.anh) - 1 and all(s >= 2.5 for s in ngu)


def test_bai_loi_thi_bo_qua_bai_do_danh_sach_van_ghi(tmp_path):
    kho = lam_kho(tmp_path)
    t = TaiGia()
    goc = t.tai_trang

    def tai(url):
        if url.startswith(GOC + "w/"):
            return "<html><body>Trang bài đổi khuôn</body></html>"
        return goc(url)

    assert lay_tin.chay(kho, tai, t.tai_anh, bay_gio=BAY_GIO, nghi=0) == 0
    assert doc(kho, "tin.json")["tin"]
    assert not list((kho / "thu" / "du-lieu" / "tin").glob("*.json"))


def test_bai_roi_khoi_danh_sach_thi_xoa_than_bai_va_anh(tmp_path):
    kho = lam_kho(tmp_path)
    assert lay_tin.chay(kho, TaiGia().tai_trang, TaiGia().tai_anh, bay_gio=BAY_GIO, nghi=0) == 0
    cu = kho / "thu" / "du-lieu" / "tin" / "000000000000.json"
    cu.write_text(json.dumps(bai_dung(ma="000000000000")), encoding="utf-8")
    anh_cu = kho / "thu" / "anh" / "tin" / "000000000000-1.webp"
    anh_cu.write_bytes(b"x")
    assert lay_tin.chay(kho, TaiGia().tai_trang, TaiGia().tai_anh, bay_gio=BAY_GIO, nghi=0) == 0
    assert not cu.exists() and not anh_cu.exists()
    giu = next((kho / "thu" / "anh" / "tin").glob("*-1.webp"))
    assert giu.exists(), "ảnh thân bài còn dùng thì giữ"


def test_anh_than_bai_loi_lan_dau_lan_sau_ghi_lai_co(tmp_path):
    kho = lam_kho(tmp_path)
    t = TaiGia()

    def anh_loi(url):
        raise OSError("mạng ngắt")

    assert lay_tin.chay(kho, t.tai_trang, anh_loi, bay_gio=BAY_GIO, nghi=0) == 0
    tep = next((kho / "thu" / "du-lieu" / "tin").glob("*.json"))
    a = next(k for k in json.loads(tep.read_text(encoding="utf-8"))["khoi"] if k["loai"] == "anh")
    assert (a["rong"], a["cao"]) == (0, 0)
    assert lay_tin.chay(kho, t.tai_trang, TaiGia().tai_anh, bay_gio=BAY_GIO, nghi=0) == 0
    a = next(k for k in json.loads(tep.read_text(encoding="utf-8"))["khoi"] if k["loai"] == "anh")
    assert (a["rong"], a["cao"]) == (960, 640), "tải được ảnh thì ghi lại cỡ"


def test_chi_anh_tai_lai_anh_than_bai(tmp_path):
    kho = lam_kho(tmp_path)
    assert lay_tin.chay(kho, TaiGia().tai_trang, TaiGia().tai_anh, bay_gio=BAY_GIO, nghi=0) == 0
    for f in (kho / "thu" / "anh" / "tin").glob("*.webp"):
        f.unlink()
    truoc = {f: f.read_bytes() for f in (kho / "thu" / "du-lieu").rglob("*.json")}
    t = TaiGia()
    assert lay_tin.chi_anh(kho, t.tai_anh, nghi=0) == 0
    assert any(u.startswith(GOC + "documents/") for u in t.anh)
    assert list((kho / "thu" / "anh" / "tin").glob("*-1.webp"))
    assert {f: f.read_bytes() for f in (kho / "thu" / "du-lieu").rglob("*.json")} == truoc, "không ghi tệp JSON"


def test_than_bai_trong_kho_dung_khuon():
    for muc in ("tin", "huong-dan"):
        ds = json.loads((KHO / "thu" / "du-lieu" / f"{muc}.json").read_text(encoding="utf-8"))["tin"]
        ma = {x["ma"] for x in ds}
        for f in (KHO / "thu" / "du-lieu" / muc).glob("*.json"):
            assert f.stem in ma, f"{muc}/{f.name} không còn trong danh sách"
            assert lay_tin.kiem_khuon_bai(json.loads(f.read_text(encoding="utf-8"))) == [], f.name
