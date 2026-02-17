import datetime

from app.maintenance import STATUS_OK, compute_status


def test_plan_far_from_due_is_ok():
    plan = {
        "interval_months": 6,
        "interval_km": 10000,
        "last_done_on": "2026-01-10",
        "last_done_km": 100000,
    }

    result = compute_status(plan, 102000, today=datetime.date(2026, 2, 18))

    assert result["status"] == STATUS_OK
    assert result["next_due_on"] == "2026-07-10"
    assert result["next_due_km"] == 110000
