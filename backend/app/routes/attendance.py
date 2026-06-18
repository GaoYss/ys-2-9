from flask import Blueprint, jsonify, request

from app.data.store import store


attendance_bp = Blueprint("attendance", __name__)

HOUR_DEDUCT_STATUSES = {"present", "late", "absent"}
HOUR_KEEP_STATUSES = {"leave"}


def _should_deduct(status):
    return status in HOUR_DEDUCT_STATUSES


def _status_reason(status):
    return {
        "present": "出勤扣减",
        "late": "迟到扣减",
        "absent": "缺勤扣减",
    }.get(status, "课时扣减")


def _has_transaction(student_id, session_id):
    return any(
        t["student_id"] == student_id and t["session_id"] == session_id
        for t in store.hour_transactions
    )


def _get_session_duration(session_id):
    session = next((s for s in store.schedule if s["id"] == session_id), None)
    if not session:
        return 2
    return store.get_course_duration(session["course_id"])


@attendance_bp.get("")
def list_attendance():
    return jsonify(store.attendance)


@attendance_bp.post("")
def record_attendance():
    payload = request.get_json() or {}
    session_id = int(payload.get("session_id", 0))
    student_id = int(payload.get("student_id", 0))
    new_status = payload.get("status", "present")

    existing = next(
        (
            item
            for item in store.attendance
            if item["session_id"] == session_id
            and item["student_id"] == student_id
        ),
        None,
    )

    hours = _get_session_duration(session_id)

    if existing:
        old_status = existing["status"]
        existing["status"] = new_status

        old_should_deduct = _should_deduct(old_status)
        new_should_deduct = _should_deduct(new_status)

        if old_should_deduct and not new_should_deduct:
            store.refund_hours(student_id, session_id, hours, "状态变更退还")
        elif not old_should_deduct and new_should_deduct:
            if not _has_transaction(student_id, session_id):
                result = store.deduct_hours(student_id, session_id, hours, _status_reason(new_status))
                if result is None:
                    return jsonify({"error": "学员课时不足，无法完成考勤记录"}), 400

        return jsonify(existing)

    if _should_deduct(new_status):
        result = store.deduct_hours(student_id, session_id, hours, _status_reason(new_status))
        if result is None:
            return jsonify({"error": "学员课时不足，无法完成考勤记录"}), 400

    record = {
        "id": store.next_id("attendance"),
        "session_id": session_id,
        "student_id": student_id,
        "status": new_status,
    }
    store.attendance.append(record)
    return jsonify(record), 201
