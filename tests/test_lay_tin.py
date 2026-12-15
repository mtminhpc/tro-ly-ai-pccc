"""Test tools/lay_tin.py — không cần mạng: HTML mẫu trong tests/mau/, ảnh giả tạo bằng Pillow."""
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


def doc_mau(ten):
    return (MAU / ten).read_text(encoding="utf-8")


# ---------- Bước 1: phân tích, làm sạch, lọc liên kết, chọn 30 ----------

def test_phan_tich_trang_luc_luong_canh_sat():
    ds = lay_tin.phan_tich(doc_mau("luc-luong-canh-sat.html"))
    assert len(ds) == 8
    t = ds[0]
    assert t["tieu_de"] == 'Tôi luyện bản lĩnh" nơi tuyến đầu năng lượng'
    assert t["ngay"] == "2026-12-14T10:03:00+07:00"
    assert t["don_vi"] == "Đội Chữa cháy và CNCH Khu vực 23"
    assert t["lien_ket"] == GOC + "w/toi-luyen-ban-linh-noi-tuyen-dau-nang-luong-2612141005"
    assert t["anh_goc"] == GOC + "image/journal/article?img_id=438416&t=1797294896991"
    assert t["tom_tat"].startswith("Trong nhịp đập hối hả")
    assert len(t["tom_tat"]) <= 160
    assert t["khu_vuc_24"] is False
    assert len(t["ma"]) == 12 and t["ma"].isalnum()


def test_phan_tich_khu_vuc_24_va_thieu_don_vi():
    ds = lay_tin.phan_tich(doc_mau("co-so.html"))
    kv24 = [t for t in ds if t["khu_vuc_24"]]
    assert len(kv24) == 1 and "Khu vực 24" in kv24[0]["don_vi"]
    thieu = [t for t in ds if t["don_vi"] == ""]
    assert len(thieu) == 1 and thieu[0]["khu_vuc_24"] is False


def test_phan_tich_ngay_kieu_gio_truoc():
    ds = lay_tin.phan_tich(doc_mau("huong-dan-cong-dong.html"))
    assert len(ds) == 8
    assert ds[0]["ngay"] == "2026-12-05T08:21:00+07:00"
    assert ds[0]["tom_tat"].startswith("Nhằm chủ động phòng ngừa")


def test_lam_sach_bo_the_giai_ma_cat_do_dai():
    assert lay_tin.lam_sach("<b>A</b>  &amp;\n B") == "A & B"
    assert lay_tin.lam_sach("&lt;script&gt;x&lt;/script&gt;Y") == "xY"
    assert lay_tin.lam_sach("PCCC&amp;amp;CNCH") == "PCCC&CNCH"
    s = lay_tin.lam_sach("chữ " * 100, toi_da=160)
    assert len(s) <= 160 and s.endswith("…")
    assert lay_tin.lam_sach("a\x00b​c") == "abc"


def test_chi_nhan_lien_ket_pc07():
    f = lay_tin.chi_nhan_lien_ket_pc07
    assert f("/w/abc?redirect=%2Ftin-tuc") == GOC + "w/abc"
    assert f(GOC + "w/abc#x") == GOC + "w/abc"
    assert f("https://trang-la.example.com/w/x") is None
    assert f("javascript:alert(1)") is None
    assert f("http://pccc-congan.hochiminhcity.gov.vn/w/x") is None
    assert f("https://pccc-congan.hochiminhcity.gov.vn.example.com/w/x") is None
    assert f("//trang-la.example.com/anh.jpg") is None
    assert f("") is None and f(None) is None
    # ảnh: giữ tham số img_id
    assert f("/image/journal/article?img_id=1&amp;t=2", giu_tham_so=True) == GOC + "image/journal/article?img_id=1&t=2"


def test_phan_tich_mau_doc_hai():
    ds = lay_tin.phan_tich(doc_mau("doc-hai.html"))
    assert len(ds) == 1, [t["tieu_de"] for t in ds]
    t = ds[0]
    assert t["lien_ket"] == GOC + "w/tin-tuong-doi-hop-le-2612130900"
    assert t["anh_goc"] == ""  # ảnh ngoài trang PC07 bị bỏ
    assert "<" not in t["tieu_de"] and ">" not in t["tieu_de"]
    assert t["tieu_de"] == 'alert(1)Tiêu đề "có ngoặc" & ký tự'
    assert t["don_vi"] == "Đội Chữa cháy và CNCH Khu vực 24" and t["khu_vuc_24"] is True
    assert len(t["tom_tat"]) <= 160 and "<" not in t["tom_tat"]


def test_chon_30_moi_bo_trung_xep_moi_truoc():
    goc = datetime(2026, 12, 1, 8, 0, tzinfo=VN)
    ds = [{"lien_ket": GOC + f"w/t{i}", "ngay": (goc + timedelta(hours=i)).isoformat()} for i in range(40)]
    ds += [dict(ds[39])]  # trùng
    kq = lay_tin.chon_30_moi(ds)
    assert len(kq) == 30
    assert kq[0]["lien_ket"] == GOC + "w/t39"
    assert kq[-1]["lien_ket"] == GOC + "w/t10"
    assert len({t["lien_ket"] for t in kq}) == 30


# ---------- Bước 2: ảnh ----------

def anh_gia(rong=1600, cao=1100):
    # nhiễu ngẫu nhiên: trường hợp xấu nhất cho cỡ tệp nén
    im = Image.frombytes("RGB", (rong, cao), random.Random(7).randbytes(rong * cao * 3))
    b = io.BytesIO()
    im.save(b, "JPEG", quality=95)
    return b.getvalue()


def test_xu_ly_anh_webp_480_duoi_60kb():
    ra = lay_tin.xu_ly_anh(anh_gia())
    assert len(ra) <= 60 * 1024
    im = Image.open(io.BytesIO(ra))
    assert im.format == "WEBP"
    assert im.width == 480


def test_xu_ly_anh_hong_thi_bao_loi():
    with pytest.raises(lay_tin.LoiAnh):
        lay_tin.xu_ly_anh(b"khong phai anh")


def test_xu_ly_anh_tu_choi_dinh_dang_ngoai_danh_sach():
    # EPS (Pillow sẽ gọi Ghostscript nếu máy có), BMP, TIFF: không nhận
    with pytest.raises(lay_tin.LoiAnh):
        lay_tin.xu_ly_anh(b"%!PS-Adobe-3.0 EPSF-3.0\n%%BoundingBox: 0 0 10 10\nshowpage\n")
    for dang in ("BMP", "TIFF"):
        b = io.BytesIO()
        Image.new("RGB", (40, 30), "red").save(b, dang)
        with pytest.raises(lay_tin.LoiAnh):
            lay_tin.xu_ly_anh(b.getvalue())


def test_xu_ly_anh_bom_tren_40_trieu_diem_anh_thi_bao_loi():
    b = io.BytesIO()
    Image.new("1", (7000, 6000)).save(b, "PNG")  # 42 triệu điểm ảnh, tệp nén rất nhỏ
    with pytest.raises(lay_tin.LoiAnh):
        lay_tin.xu_ly_anh(b.getvalue())


# ---------- Bước 2-3: chạy cả luồng với hàm tải giả ----------

def tai_trang_mau(url):
    ten = {
        GOC + "luc-luong-canh-sat-pccc-va-cnch": "luc-luong-canh-sat.html",
        GOC + "huong-dan-cong-dong": "huong-dan-cong-dong.html",
        GOC + "luc-luong-pccc-va-cnch-co-so": "co-so.html",
    }.get(url)
    if ten is None:
        raise OSError("không có mẫu")
    return doc_mau(ten)


def tai_anh_gia(url):
    assert url.startswith(GOC + "image/")
    return anh_gia(800, 600)


def lam_kho(tmp_path):
    (tmp_path / "thu" / "du-lieu").mkdir(parents=True)
    (tmp_path / "thu" / "anh" / "tin").mkdir(parents=True)
    return tmp_path


BAY_GIO = datetime(2026, 12, 15, 14, 0, tzinfo=VN)


def test_chay_ghi_tin_json_dung_luoc_do(tmp_path):
    kho = lam_kho(tmp_path)
    cu = kho / "thu" / "anh" / "tin" / "cu000000000.webp"
    cu.write_bytes(b"x")
    ma = lay_tin.chay(kho, tai_trang_mau, tai_anh_gia, bay_gio=BAY_GIO, nghi=0)
    assert ma == 0
    d = json.loads((kho / "thu" / "du-lieu" / "tin.json").read_text(encoding="utf-8"))
    assert lay_tin.kiem_khuon(d) == []
    assert d["cap_nhat"] == "2026-12-15T14:00:00+07:00"
    assert d["nguon"] == {"ten": "Phòng Cảnh sát PCCC và CNCH – Công an TP.HCM", "trang": GOC}
    assert 1 <= len(d["tin"]) <= 30
    for t in d["tin"]:
        assert set(t) == {"ma", "tieu_de", "ngay", "don_vi", "tom_tat", "lien_ket", "anh", "anh_goc", "khu_vuc_24"}
        assert t["lien_ket"].startswith(GOC)
        assert t["anh"] == f"anh/tin/{t['ma']}.webp"
        # nguồn ảnh (để --chi-anh tải lại khi ảnh không nằm trong Git)
        assert t["anh_goc"].startswith(GOC + "image/")
        f = kho / "thu" / t["anh"]
        assert f.exists() and f.stat().st_size <= 60 * 1024
    ngay = [t["ngay"] for t in d["tin"]]
    assert ngay == sorted(ngay, reverse=True)
    assert not cu.exists(), "ảnh ngoài 30 tin mới nhất phải xoá"


def test_chay_khong_tai_lai_anh_da_co(tmp_path):
    kho = lam_kho(tmp_path)
    assert lay_tin.chay(kho, tai_trang_mau, tai_anh_gia, bay_gio=BAY_GIO, nghi=0) == 0
    dem = []

    def tai_anh_dem(url):
        dem.append(url)
        return anh_gia(800, 600)

    assert lay_tin.chay(kho, tai_trang_mau, tai_anh_dem, bay_gio=BAY_GIO + timedelta(hours=4), nghi=0) == 0
    assert dem == []


def test_chay_khong_doi_thi_khong_ghi_lai(tmp_path):
    kho = lam_kho(tmp_path)
    assert lay_tin.chay(kho, tai_trang_mau, tai_anh_gia, bay_gio=BAY_GIO, nghi=0) == 0
    f = kho / "thu" / "du-lieu" / "tin.json"
    truoc = f.read_bytes()
    assert lay_tin.chay(kho, tai_trang_mau, tai_anh_gia, bay_gio=BAY_GIO + timedelta(hours=4), nghi=0) == 0
    assert f.read_bytes() == truoc


def test_anh_loi_thi_tin_van_giu_anh_rong(tmp_path):
    kho = lam_kho(tmp_path)

    def tai_anh_hong(url):
        raise OSError("mất mạng")

    assert lay_tin.chay(kho, tai_trang_mau, tai_anh_hong, bay_gio=BAY_GIO, nghi=0) == 0
    d = json.loads((kho / "thu" / "du-lieu" / "tin.json").read_text(encoding="utf-8"))
    assert all(t["anh"] == "" for t in d["tin"])
    assert lay_tin.kiem_khuon(d) == []


def test_ra_0_tin_thi_giu_tep_cu_va_bao_loi(tmp_path):
    kho = lam_kho(tmp_path)
    f = kho / "thu" / "du-lieu" / "tin.json"
    f.write_text('{"cu": true}', encoding="utf-8")
    (kho / "thu" / "anh" / "tin" / "giu00000000.webp").write_bytes(b"x")

    def tai_trang_rong(url):
        return "<html><body>Trang đổi khuôn</body></html>"

    ma = lay_tin.chay(kho, tai_trang_rong, tai_anh_gia, bay_gio=BAY_GIO, nghi=0)
    assert ma != 0
    assert f.read_text(encoding="utf-8") == '{"cu": true}'
    assert (kho / "thu" / "anh" / "tin" / "giu00000000.webp").exists()


def test_mat_mang_toan_bo_thi_giu_tep_cu(tmp_path):
    kho = lam_kho(tmp_path)
    f = kho / "thu" / "du-lieu" / "tin.json"
    f.write_text('{"cu": true}', encoding="utf-8")

    def tai_trang_hong(url):
        raise OSError("mất mạng")

    assert lay_tin.chay(kho, tai_trang_hong, tai_anh_gia, bay_gio=BAY_GIO, nghi=0) != 0
    assert f.read_text(encoding="utf-8") == '{"cu": true}'


def test_chuyen_muc_hong_hoac_0_tin_thi_in_canh_bao_github(tmp_path, capsys):
    kho = lam_kho(tmp_path)

    def tai(url):
        if url.endswith("huong-dan-cong-dong"):
            return "<html><body>đổi khuôn</body></html>"  # 0 tin
        return tai_trang_mau(url)  # chuyên-ngành, tin-tuc: lỗi tải

    assert lay_tin.chay(kho, tai, tai_anh_gia, bay_gio=BAY_GIO, nghi=0) == 0
    ra = capsys.readouterr().out
    assert "::warning::huong-dan-cong-dong" in ra
    assert "::warning::luc-luong-pccc-va-cnch-chuyen-nganh" in ra
    assert "::warning::tin-tuc" in ra
    assert "::warning::luc-luong-canh-sat-pccc-va-cnch" not in ra


def test_kv24_do_them_tieu_de_tom_tat_khi_don_vi_rong():
    f = lay_tin.la_kv24
    assert f("Đội Chữa cháy và CNCH Khu vực 24", "", "") is True
    assert f("", "Đội KV24 diễn tập tại chung cư", "") is True
    assert f("", "Tin", "Cán bộ Khu vực 24 tuyên truyền") is True
    assert f("", "Khu vực 245 diễn tập", "") is False
    assert f("", "Tin chung", "Khu vực 2 và 4") is False
    # đơn vị có ghi (khác KV24) thì không dò tiêu đề
    assert f("Đội Chữa cháy và CNCH Khu vực 23", "Phối hợp với Khu vực 24", "") is False
    html_ = """<div class="card"><h3 class="title-clamp"><a href="/w/kv24-dien-tap">Đội KV24 diễn tập</a></h3>
    <small>14/12/2026 10:03</small><div class="desc-clamp">Tóm tắt</div></div>"""
    (t,) = lay_tin.phan_tich(html_)
    assert t["don_vi"] == "" and t["khu_vuc_24"] is True
    d = {"cap_nhat": "2026-12-15T14:00:00+07:00", "nguon": {"ten": "x", "trang": GOC},
         "tin": [{k: (t[k] if k != "anh" else "") for k in lay_tin.TRUONG}]}
    assert lay_tin.kiem_khuon(d) == []


def test_kiem_khuon_bat_loi():
    tot = {
        "cap_nhat": "2026-12-15T14:00:00+07:00",
        "nguon": {"ten": "x", "trang": GOC},
        "tin": [{"ma": "abcdef012345", "tieu_de": "T", "ngay": "2026-12-14T10:03:00+07:00", "don_vi": "",
                 "tom_tat": "", "lien_ket": GOC + "w/a", "anh": "", "anh_goc": "", "khu_vuc_24": False}],
    }
    assert lay_tin.kiem_khuon(tot) == []
    co_anh = json.loads(json.dumps(tot))
    co_anh["tin"][0]["anh_goc"] = GOC + "image/journal/article?img_id=1&t=2"
    assert lay_tin.kiem_khuon(co_anh) == []
    for xau_goc in ("https://trang-la.example.com/image/a.jpg", GOC + "w/a", "http://pccc-congan.hochiminhcity.gov.vn/image/a"):
        xau = json.loads(json.dumps(tot))
        xau["tin"][0]["anh_goc"] = xau_goc
        assert lay_tin.kiem_khuon(xau), xau_goc
    xau = json.loads(json.dumps(tot))
    xau["tin"][0]["lien_ket"] = "https://trang-la.example.com/w/a"
    assert lay_tin.kiem_khuon(xau)
    xau = json.loads(json.dumps(tot))
    xau["tin"][0]["anh"] = "https://trang-la.example.com/a.webp"
    assert lay_tin.kiem_khuon(xau)
    xau = json.loads(json.dumps(tot))
    xau["tin"][0]["tom_tat"] = "a" * 161
    assert lay_tin.kiem_khuon(xau)
    xau = json.loads(json.dumps(tot))
    xau["tin"] = []
    assert lay_tin.kiem_khuon(xau)
    xau = json.loads(json.dumps(tot))
    xau["tin"] = xau["tin"] * 31
    assert lay_tin.kiem_khuon(xau)


# ---------- --chi-anh: ảnh không nằm trong Git, tải lại theo tin.json đã có ----------

def kho_co_tin_mat_anh(tmp_path):
    """Kho có tin.json do chay() ghi, rồi xoá hết ảnh (như bản checkout mới trên GitHub Actions)."""
    kho = lam_kho(tmp_path)
    assert lay_tin.chay(kho, tai_trang_mau, tai_anh_gia, bay_gio=BAY_GIO, nghi=0) == 0
    for f in (kho / "thu" / "anh" / "tin").glob("*.webp"):
        f.unlink()
    return kho


def test_chi_anh_tai_lai_anh_theo_tin_json_khong_sua_tin_json(tmp_path):
    kho = kho_co_tin_mat_anh(tmp_path)
    f = kho / "thu" / "du-lieu" / "tin.json"
    truoc = f.read_bytes()
    d = json.loads(truoc)
    dem = []

    def tai_anh_dem(url):
        dem.append(url)
        return tai_anh_gia(url)

    assert lay_tin.chi_anh(kho, tai_anh_dem, nghi=0) == 0
    assert f.read_bytes() == truoc, "--chi-anh không được ghi tin.json"
    assert sorted(dem) == sorted(t["anh_goc"] for t in d["tin"] if t["anh"])
    for t in d["tin"]:
        if t["anh"]:
            a = kho / "thu" / t["anh"]
            assert a.exists() and a.stat().st_size <= 60 * 1024
            assert Image.open(a).size == (480, 320)


def test_chi_anh_khong_tai_lai_anh_da_co(tmp_path):
    kho = lam_kho(tmp_path)
    assert lay_tin.chay(kho, tai_trang_mau, tai_anh_gia, bay_gio=BAY_GIO, nghi=0) == 0
    dem = []
    assert lay_tin.chi_anh(kho, lambda u: dem.append(u) or anh_gia(800, 600), nghi=0) == 0
    assert dem == []


def test_chi_anh_bo_qua_tin_khong_co_anh(tmp_path):
    kho = kho_co_tin_mat_anh(tmp_path)
    f = kho / "thu" / "du-lieu" / "tin.json"
    d = json.loads(f.read_text(encoding="utf-8"))
    d["tin"][0]["anh"] = ""  # tin.json ghi tin này không có ảnh: không tải
    f.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    dem = []
    assert lay_tin.chi_anh(kho, lambda u: dem.append(u) or anh_gia(800, 600), nghi=0) == 0
    assert d["tin"][0]["anh_goc"] not in dem
    assert not (kho / "thu" / "anh" / "tin" / f"{d['tin'][0]['ma']}.webp").exists()


def test_chi_anh_anh_loi_thi_bo_qua_anh_do(tmp_path):
    kho = kho_co_tin_mat_anh(tmp_path)
    d = json.loads((kho / "thu" / "du-lieu" / "tin.json").read_text(encoding="utf-8"))
    co_anh = [t for t in d["tin"] if t["anh"]]
    hong = co_anh[0]["anh_goc"]

    def tai(url):
        if url == hong:
            b = io.BytesIO()
            Image.new("RGB", (40, 30), "red").save(b, "BMP")  # định dạng ngoài danh sách
            return b.getvalue()
        return anh_gia(800, 600)

    assert lay_tin.chi_anh(kho, tai, nghi=0) == 0
    thu = kho / "thu" / "anh" / "tin"
    assert not (thu / f"{co_anh[0]['ma']}.webp").exists()
    assert all((thu / f"{t['ma']}.webp").exists() for t in co_anh[1:])
    assert not list(thu.glob("*.tam"))


def test_chi_anh_tin_json_sai_khuon_thi_bao_loi_khong_tai(tmp_path):
    kho = kho_co_tin_mat_anh(tmp_path)
    f = kho / "thu" / "du-lieu" / "tin.json"
    d = json.loads(f.read_text(encoding="utf-8"))
    d["tin"][0]["anh_goc"] = "https://trang-la.example.com/image/a.jpg"  # ngoài trang PC07
    f.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    dem = []
    assert lay_tin.chi_anh(kho, lambda u: dem.append(u) or anh_gia(800, 600), nghi=0) != 0
    assert dem == []


def test_chi_anh_khong_co_tin_json_thi_bao_loi(tmp_path):
    kho = lam_kho(tmp_path)
    assert lay_tin.chi_anh(kho, tai_anh_gia, nghi=0) != 0


def test_main_chi_anh_dung_bo_tai_that(tmp_path, monkeypatch):
    """--chi-anh đi qua tai_anh_that (chỉ host PC07, chặn chuyển hướng), không tải trang chuyên mục."""
    kho = kho_co_tin_mat_anh(tmp_path)
    dem = []
    monkeypatch.setattr(lay_tin, "tai_anh_that", lambda u: dem.append(u) or anh_gia(800, 600))
    monkeypatch.setattr(lay_tin, "tai_trang_that", lambda u: pytest.fail("--chi-anh không được tải trang tin"))
    assert lay_tin.main(["--chi-anh", "--kho", str(kho), "--nghi", "0"]) == 0
    assert dem and all(u.startswith(GOC + "image/") for u in dem)


# ---------- An toàn tải: không đi theo chuyển hướng ra ngoài gốc ----------

class _May:
    """Máy chủ HTTP nội bộ đếm số yêu cầu; /di-ngoai chuyển hướng sang máy khác, /di-trong sang /dich."""

    def __init__(self, ngoai=None):
        import http.server
        import threading

        may = self
        self.dem = []

        class XuLy(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a):
                pass

            def do_GET(self):
                may.dem.append(self.path)
                if self.path == "/di-ngoai":
                    self.send_response(302)
                    self.send_header("Location", ngoai)
                    self.end_headers()
                elif self.path == "/di-trong":
                    self.send_response(302)
                    self.send_header("Location", "/dich")
                    self.end_headers()
                else:
                    b = b"<html>ok</html>"
                    self.send_response(200)
                    self.send_header("Content-Type", "text/html; charset=utf-8")
                    self.send_header("Content-Length", str(len(b)))
                    self.end_headers()
                    self.wfile.write(b)

        self.srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), XuLy)
        self.goc = f"http://127.0.0.1:{self.srv.server_address[1]}/"
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()

    def dong(self):
        self.srv.shutdown()
        self.srv.server_close()


def test_khong_di_theo_chuyen_huong_ra_ngoai_goc():
    la = _May()
    goc = _May(ngoai=la.goc + "bi-mat")
    try:
        mo = lay_tin.tao_bo_mo(goc.goc)
        with pytest.raises(Exception):
            mo.open(goc.goc + "di-ngoai", timeout=5)
        assert la.dem == [], "yêu cầu đã đi tới máy ngoài gốc"
        # chuyển hướng trong gốc vẫn đi theo
        with mo.open(goc.goc + "di-trong", timeout=5) as r:
            assert r.geturl() == goc.goc + "dich"
    finally:
        la.dong()
        goc.dong()


def test_tin_json_trong_kho_dung_khuon():
    """Tệp thật trong kho (do workflow ghi). Ảnh KHÔNG nằm trong Git (.gitignore): bản checkout mới
    chưa có ảnh; ảnh nào đã tải về thư mục làm việc thì phải đúng cỡ và không thừa."""
    d = json.loads((KHO / "thu" / "du-lieu" / "tin.json").read_text(encoding="utf-8"))
    assert lay_tin.kiem_khuon(d) == []
    hd = json.loads((KHO / "thu" / "du-lieu" / "huong-dan.json").read_text(encoding="utf-8"))
    assert lay_tin.kiem_khuon(hd) == []
    anh = {t["anh"].split("/")[-1] for t in d["tin"] + hd["tin"] if t["anh"]}
    for ten in anh:
        f = KHO / "thu" / "anh" / "tin" / ten
        if f.exists():
            assert f.stat().st_size <= 60 * 1024
            assert Image.open(f).size == (480, 320)
    # ảnh trong thân bài (du-lieu/tin|huong-dan/<mã>.json, khối "anh": anh/tin/<mã>-<n>.webp) cũng là ảnh đang dùng
    for thu_muc in ("tin", "huong-dan"):
        for tep in (KHO / "thu" / "du-lieu" / thu_muc).glob("*.json"):
            for k in json.loads(tep.read_text(encoding="utf-8")).get("khoi", []):
                if k.get("loai") == "anh" and k.get("anh"):
                    anh.add(k["anh"].split("/")[-1])
    thua = {f.name for f in (KHO / "thu" / "anh" / "tin").glob("*")} - anh
    assert not thua, f"ảnh thừa: {thua}"


# ---------- Hướng dẫn cộng đồng (Board 15/12): huong-dan.json riêng, chỉ bài của chuyên mục này ----------

def _doc(kho, ten):
    return json.loads((kho / "thu" / "du-lieu" / ten).read_text(encoding="utf-8"))


def test_huong_dan_json_chi_bai_chuyen_muc_huong_dan_cong_dong(tmp_path):
    kho = lam_kho(tmp_path)
    assert lay_tin.chay(kho, tai_trang_mau, tai_anh_gia, bay_gio=BAY_GIO, nghi=0) == 0
    hd = _doc(kho, "huong-dan.json")
    assert lay_tin.kiem_khuon(hd) == []
    assert hd["cap_nhat"] == "2026-12-15T14:00:00+07:00"
    mong = {t["lien_ket"] for t in lay_tin.phan_tich(doc_mau("huong-dan-cong-dong.html"))}
    assert mong and {t["lien_ket"] for t in hd["tin"]} == mong
    assert len(hd["tin"]) <= 30
    for t in hd["tin"]:
        assert t["anh"] == f"anh/tin/{t['ma']}.webp" and (kho / "thu" / t["anh"]).exists()
    # Tin tức giữ như cũ: tin.json vẫn gộp mọi chuyên mục
    tin = _doc(kho, "tin.json")
    assert {t["lien_ket"] for t in tin["tin"]} - mong, "tin.json vẫn có bài của chuyên mục khác"


def test_huong_dan_giu_anh_ca_khi_ngoai_30_tin_moi(tmp_path, monkeypatch):
    kho = lam_kho(tmp_path)
    # tin.json chỉ còn 1 tin (gọi chon_30_moi mặc định): ảnh hướng dẫn ngoài tin.json vẫn phải giữ
    monkeypatch.setattr(lay_tin.chon_30_moi, "__defaults__", (1,))
    assert lay_tin.chay(kho, tai_trang_mau, tai_anh_gia, bay_gio=BAY_GIO, nghi=0) == 0
    assert len(_doc(kho, "tin.json")["tin"]) == 1
    hd = _doc(kho, "huong-dan.json")
    assert len(hd["tin"]) > 1
    for t in hd["tin"]:
        if t["anh"]:
            assert (kho / "thu" / t["anh"]).exists()


def test_huong_dan_0_bai_thi_giu_tep_cu_va_anh_cu(tmp_path, capsys):
    kho = lam_kho(tmp_path)
    assert lay_tin.chay(kho, tai_trang_mau, tai_anh_gia, bay_gio=BAY_GIO, nghi=0) == 0
    f = kho / "thu" / "du-lieu" / "huong-dan.json"
    truoc = f.read_bytes()

    def tai(url):
        if url.endswith("huong-dan-cong-dong"):
            return "<html><body>đổi khuôn</body></html>"
        return tai_trang_mau(url)

    assert lay_tin.chay(kho, tai, tai_anh_gia, bay_gio=BAY_GIO + timedelta(hours=4), nghi=0) == 0
    assert f.read_bytes() == truoc
    for t in json.loads(truoc)["tin"]:
        if t["anh"]:
            assert (kho / "thu" / t["anh"]).exists(), "ảnh hướng dẫn cũ còn dùng thì không xoá"
    assert "::warning::huong-dan-cong-dong" in capsys.readouterr().out


def test_huong_dan_cong_don_bai_cu_toi_da_30(tmp_path):
    """Trang chuyên mục chỉ hiện vài bài mới: huong-dan.json gộp bài cũ đã có, giữ 30 bài mới nhất."""
    kho = lam_kho(tmp_path)
    assert lay_tin.chay(kho, tai_trang_mau, tai_anh_gia, bay_gio=BAY_GIO, nghi=0) == 0
    f = kho / "thu" / "du-lieu" / "huong-dan.json"
    d = json.loads(f.read_text(encoding="utf-8"))
    mau = d["tin"][0]
    cu = []
    for i in range(40):
        lk = f"{GOC}w/bai-cu-{i}"
        cu.append({**mau, "ma": lay_tin.ma_tin(lk), "lien_ket": lk, "anh": "", "anh_goc": "",
                   "ngay": f"2025-01-{i % 28 + 1:02d}T08:00:00+07:00"})
    d["tin"] = (d["tin"] + cu)[:30]
    f.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    moi = {t["lien_ket"] for t in lay_tin.phan_tich(doc_mau("huong-dan-cong-dong.html"))}
    assert lay_tin.chay(kho, tai_trang_mau, tai_anh_gia, bay_gio=BAY_GIO + timedelta(hours=4), nghi=0) == 0
    sau = json.loads(f.read_text(encoding="utf-8"))
    assert lay_tin.kiem_khuon(sau) == []
    assert len(sau["tin"]) == 30
    assert moi <= {t["lien_ket"] for t in sau["tin"]}, "bài mới luôn có"
    ngay = [t["ngay"] for t in sau["tin"]]
    assert ngay == sorted(ngay, reverse=True)


def test_chi_anh_tai_ca_anh_huong_dan(tmp_path):
    kho = lam_kho(tmp_path)
    assert lay_tin.chay(kho, tai_trang_mau, tai_anh_gia, bay_gio=BAY_GIO, nghi=0) == 0
    for f in (kho / "thu" / "anh" / "tin").glob("*.webp"):
        f.unlink()
    assert lay_tin.chi_anh(kho, tai_anh_gia, nghi=0) == 0
    for t in _doc(kho, "huong-dan.json")["tin"]:
        if t["anh"]:
            assert (kho / "thu" / t["anh"]).exists()


def test_chi_anh_huong_dan_sai_khuon_thi_bo_qua_tep_do(tmp_path):
    kho = lam_kho(tmp_path)
    assert lay_tin.chay(kho, tai_trang_mau, tai_anh_gia, bay_gio=BAY_GIO, nghi=0) == 0
    f = kho / "thu" / "du-lieu" / "huong-dan.json"
    d = json.loads(f.read_text(encoding="utf-8"))
    d["tin"][0]["anh_goc"] = "https://trang-la.example.com/image/a.jpg"
    f.write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")
    for x in (kho / "thu" / "anh" / "tin").glob("*.webp"):
        x.unlink()
    dem = []
    assert lay_tin.chi_anh(kho, lambda u: dem.append(u) or anh_gia(800, 600), nghi=0) == 0
    assert all(u.startswith(GOC) for u in dem)


def test_anh_tin_khong_nam_trong_git():
    """Ảnh tin không commit (kho công khai, không tích ảnh trong lịch sử): thư mục ảnh bị .gitignore."""
    dong = (KHO / ".gitignore").read_text(encoding="utf-8").splitlines()
    assert "thu/anh/tin/" in dong
