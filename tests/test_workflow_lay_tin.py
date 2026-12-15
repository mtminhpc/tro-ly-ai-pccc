"""Đọc .github/workflows/lay-tin.yml: lịch 4 lần/ngày, chạy tay, quyền ghi, chỉ commit khi đổi."""
from pathlib import Path

import yaml

KHO = Path(__file__).resolve().parents[1]
WF = KHO / ".github" / "workflows" / "lay-tin.yml"


def doc():
    d = yaml.safe_load(WF.read_text(encoding="utf-8"))
    # YAML 1.1 đọc khoá "on" thành True
    return d, d.get("on", d.get(True))


def test_lich_va_chay_tay():
    _, on = doc()
    assert on["schedule"] == [{"cron": "0 23,3,7,11 * * *"}]  # 06, 10, 14, 18 giờ VN
    assert "workflow_dispatch" in on


def test_quyen_chi_ghi_noi_dung():
    d, _ = doc()
    assert d["permissions"] == {"contents": "write"}
    assert "concurrency" in d


def test_cac_buoc():
    d, _ = doc()
    (job,) = d["jobs"].values()
    chay = "\n".join(b.get("run", "") for b in job["steps"])
    assert "pip install -r tools/requirements.txt" in chay
    assert "python -m pytest" in chay
    assert "python tools/lay_tin.py" in chay
    assert "git diff --cached --quiet" in chay  # chỉ commit khi có thay đổi
    assert "git add thu/du-lieu/tin.json thu/anh/tin" in chay
    assert job.get("timeout-minutes", 0) > 0
