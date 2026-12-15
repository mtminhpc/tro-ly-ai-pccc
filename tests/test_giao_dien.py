"""Board 15/12 (mẫu điện thoại gọn v2, duyệt "Được, sửa trang thật"): chữ hiển thị trên trang thử.

Chữ chạy do quy trình lấy tin nối thêm tiêu đề tin PC07; các dòng gốc trong chu-chay.json là chữ của nhóm vận hành,
không được còn chữ "minh hoạ" (đã thay bằng "dữ liệu mẫu").
"""
import json
import re
from pathlib import Path

KHO = Path(__file__).resolve().parent.parent
THU = KHO / "thu"
MINH_HOA = re.compile(r"minh ho[aạ]", re.IGNORECASE)


def test_chu_chay_khong_con_chu_minh_hoa():
    d = json.loads((THU / "du-lieu" / "chu-chay.json").read_text(encoding="utf-8"))
    for x in d["dong"]:
        assert not MINH_HOA.search(x["chu"]), x["chu"]
    assert any("dữ liệu mẫu" in x["chu"] for x in d["dong"]), "vẫn nói thật AI chưa mở"


def test_trang_va_khung_trinh_dien_khong_con_chu_minh_hoa():
    for ten in ("index.html", "js/hud.js", "js/trang.js", "js/bo-tri.js", "du-lieu/minh-hoa.json", "du-lieu/faq.json"):
        assert not MINH_HOA.search((THU / ten).read_text(encoding="utf-8")), ten


def test_dau_trang_viet_hoa_chu_trang():
    html = (THU / "index.html").read_text(encoding="utf-8")
    assert '<span class="dau-thu">(Trang trong giai đoạn hoạt động thử nghiệm)</span>' in html
    assert "(trang trong giai đoạn" not in html
