from flask import Blueprint, jsonify, request

from app.data.store import store


attendance_bp = Blueprint("attendance", __name__)

HOUR_DEDUCT_STATUSES = {"present", "late", "absent"}


def _should_deduct(status):
    return status in HOUR_DEDUCT_STATUSES


def _status_reason(status):
    return {
        "present": "出勤扣减",
        "late": "迟到扣减",
        "absent": "缺勤扣减",
    }.get(status, "课时扣减")


def _status_label(status):
    return {
        "present": "出勤",
        "late": "迟到",
        "leave": "请假",
        "absent": "缺勤",
    }.get(status, status)


def _get_net_deducted(student_id, session_id):
    deducted = 0
    refunded = 0
    for t in store.hour_transactions:
        if t["student_id"] == student_id and t["session_id"] == session_id:
            if t["type"] == "deduct":
                deducted += t["hours"]
            elif t["type"] == "refund":
                refunded += t["hours"]
    return deducted - refunded


def _get_session_duration(session_id):
    session = next((s for s in store.schedule if s["id"] == session_id), None)
    if not session:
        return 2
    return store.get_course_duration(session["course_id"])


def _get_student_total_hours(student_id):
    package = store.get_student_package(student_id)
    if not package:
        return 0
    package_def = next((p for p in store.lesson_packages if p["id"] == package["package_id"]), None)
    return package_def["total_hours"] if package_def else 0


def _build_response(record, hour_change=None, old_status=None, new_status=None):
    data = dict(record)
    if hour_change is not None:
        data["hour_change"] = hour_change
    if old_status is not None and new_status is not None:
        data["status_change"] = {
            "old": old_status,
            "old_label": _status_label(old_status),
            "new": new_status,
            "new_label": _status_label(new_status),
        }
    return data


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
    new_should_deduct = _should_deduct(new_status)

    if existing:
        old_status = existing["status"]
        old_should_deduct = _should_deduct(old_status)

        if old_status == new_status:
            return jsonify(_build_response(existing, hour_change=None, old_status=old_status, new_status=new_status))

        if old_should_deduct == new_should_deduct:
            existing["status"] = new_status
            return jsonify(_build_response(
                existing,
                hour_change={"change_type": "none", "message": "状态变更但不影响课时", "hours": 0},
                old_status=old_status,
                new_status=new_status,
            ))

        net_deducted = _get_net_deducted(student_id, session_id)

        if old_should_deduct and not new_should_deduct:
            hour_change = {"change_type": "none", "message": "无可退还课时", "hours": 0}
            if net_deducted > 0:
                package = store.get_student_package(student_id)
                old_remaining = package["remaining_hours"] if package else 0
                refund_amount = min(net_deducted, hours)
                result = store.refund_hours(student_id, session_id, refund_amount, "状态变更退还")
                if result is not None:
                    actual_refunded = result["remaining_hours"] - old_remaining
                    hour_change = {
                        "change_type": "refund",
                        "message": f"课时已退还 +{actual_refunded}h",
                        "hours": actual_refunded,
                        "old_remaining": old_remaining,
                        "new_remaining": result["remaining_hours"],
                    }
            existing["status"] = new_status
            return jsonify(_build_response(existing, hour_change=hour_change, old_status=old_status, new_status=new_status))

        if not old_should_deduct and new_should_deduct:
            hour_change = {"change_type": "none", "message": "该课次已扣减过课时", "hours": 0}
            if net_deducted <= 0:
                package = store.get_student_package(student_id)
                if not package:
                    return jsonify({"error": "该学员未购买课时包"}), 400
                if package["remaining_hours"] < hours:
                    return jsonify({"error": f"学员课时不足（剩余{package['remaining_hours']}h，需要{hours}h）"}), 400
                old_remaining = package["remaining_hours"]
                result = store.deduct_hours(student_id, session_id, hours, _status_reason(new_status))
                if result is None:
                    return jsonify({"error": "课时扣减失败"}), 400
                actual_deducted = old_remaining - result["remaining_hours"]
                hour_change = {
                    "change_type": "deduct",
                    "message": f"已扣减课时 -{actual_deducted}h",
                    "hours": actual_deducted,
                    "old_remaining": old_remaining,
                    "new_remaining": result["remaining_hours"],
                }
            existing["status"] = new_status
            return jsonify(_build_response(existing, hour_change=hour_change, old_status=old_status, new_status=new_status))

    hour_change = {"change_type": "none", "message": "请假不计扣课时", "hours": 0}
    if new_should_deduct:
        package = store.get_student_package(student_id)
        if not package:
            return jsonify({"error": "该学员未购买课时包"}), 400
        if package["remaining_hours"] < hours:
            return jsonify({"error": f"学员课时不足（剩余{package['remaining_hours']}h，需要{hours}h）"}), 400
        net_deducted = _get_net_deducted(student_id, session_id)
        if net_deducted <= 0:
            old_remaining = package["remaining_hours"]
            result = store.deduct_hours(student_id, session_id, hours, _status_reason(new_status))
            if result is None:
                return jsonify({"error": "课时扣减失败"}), 400
            actual_deducted = old_remaining - result["remaining_hours"]
            hour_change = {
                "change_type": "deduct",
                "message": f"已扣减课时 -{actual_deducted}h",
                "hours": actual_deducted,
                "old_remaining": old_remaining,
                "new_remaining": result["remaining_hours"],
            }

    record = {
        "id": store.next_id("attendance"),
        "session_id": session_id,
        "student_id": student_id,
        "status": new_status,
    }
    store.attendance.append(record)
    return jsonify(_build_response(record, hour_change=hour_change, old_status=None, new_status=new_status)), 201
