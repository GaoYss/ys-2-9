from datetime import date

from flask import Blueprint, jsonify, request

from app.data.store import store


lesson_packages_bp = Blueprint("lesson_packages", __name__)


@lesson_packages_bp.get("")
def list_packages():
    return jsonify(store.lesson_packages)


@lesson_packages_bp.post("")
def create_package():
    payload = request.get_json() or {}
    package = {
        "id": store.next_id("lesson_packages"),
        "name": payload.get("name", ""),
        "total_hours": int(payload.get("total_hours", 0)),
        "price": float(payload.get("price", 0)),
    }
    store.lesson_packages.append(package)
    return jsonify(package), 201


def _calc_used_hours(student_id):
    used = 0
    for t in store.hour_transactions:
        if t["student_id"] == student_id:
            if t["type"] == "deduct":
                used += t["hours"]
            elif t["type"] == "refund":
                used -= t["hours"]
    return max(0, used)


@lesson_packages_bp.get("/students")
def list_student_packages():
    result = []
    for item in store.student_lesson_packages:
        package = next((p for p in store.lesson_packages if p["id"] == item["package_id"]), None)
        used_hours = _calc_used_hours(item["student_id"])
        total_hours = package["total_hours"] if package else 0
        result.append({
            **item,
            "package_name": package["name"] if package else "未知",
            "total_hours": total_hours,
            "used_hours": used_hours,
        })
    return jsonify(result)


@lesson_packages_bp.get("/students/<int:student_id>")
def get_student_package(student_id):
    item = store.get_student_package(student_id)
    if not item:
        return jsonify({"error": "未找到该学员的课时包"}), 404
    package = next((p for p in store.lesson_packages if p["id"] == item["package_id"]), None)
    used_hours = _calc_used_hours(student_id)
    total_hours = package["total_hours"] if package else 0
    result = {
        **item,
        "package_name": package["name"] if package else "未知",
        "total_hours": total_hours,
        "used_hours": used_hours,
    }
    return jsonify(result)


@lesson_packages_bp.post("/students")
def assign_package():
    payload = request.get_json() or {}
    student_id = int(payload.get("student_id", 0))
    package_id = int(payload.get("package_id", 0))

    existing = store.get_student_package(student_id)
    package = next((p for p in store.lesson_packages if p["id"] == package_id), None)
    if not package:
        return jsonify({"error": "课时包不存在"}), 400

    if existing:
        existing["package_id"] = package_id
        existing["remaining_hours"] += package["total_hours"]
        return jsonify(existing)

    record = {
        "id": store.next_id("student_lesson_packages"),
        "student_id": student_id,
        "package_id": package_id,
        "remaining_hours": package["total_hours"],
        "purchased_at": str(date.today()),
    }
    store.student_lesson_packages.append(record)
    return jsonify(record), 201


@lesson_packages_bp.get("/transactions")
def list_transactions():
    result = []
    for item in store.hour_transactions:
        result.append({
            **item,
        })
    return jsonify(result)
