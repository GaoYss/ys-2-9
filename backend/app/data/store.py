from copy import deepcopy
from datetime import date, datetime


class TrainingStore:
    def __init__(self):
        self.classes = [
            {
                "id": 1,
                "name": "Python Flask 周末班",
                "level": "入门",
                "teacher": "张老师",
                "room": "A-201",
                "status": "开课中",
                "capacity": 28,
                "students": [
                    {"id": 1, "name": "李明", "phone": "13800000001"},
                    {"id": 2, "name": "王雨", "phone": "13800000002"},
                    {"id": 3, "name": "陈晨", "phone": "13800000003"},
                ],
            },
            {
                "id": 2,
                "name": "React 全栈进阶班",
                "level": "进阶",
                "teacher": "刘老师",
                "room": "B-105",
                "status": "招生中",
                "capacity": 24,
                "students": [
                    {"id": 4, "name": "赵一", "phone": "13800000004"},
                    {"id": 5, "name": "周航", "phone": "13800000005"},
                ],
            },
        ]
        self.courses = [
            {"id": 1, "title": "Flask API 设计", "duration": 2, "category": "后端"},
            {"id": 2, "title": "React 组件化开发", "duration": 2, "category": "前端"},
            {"id": 3, "title": "数据库建模实践", "duration": 2, "category": "工程"},
            {"id": 4, "title": "项目联调与部署", "duration": 3, "category": "工程"},
        ]
        self.schedule = [
            {
                "id": 1,
                "class_id": 1,
                "course_id": 1,
                "date": str(date.today()),
                "time": "09:00-11:00",
                "room": "A-201",
                "teacher": "张老师",
            }
        ]
        self.attendance = [
            {"id": 1, "session_id": 1, "student_id": 1, "status": "present"},
            {"id": 2, "session_id": 1, "student_id": 2, "status": "late"},
            {"id": 3, "session_id": 1, "student_id": 3, "status": "absent"},
        ]
        self.lesson_packages = [
            {"id": 1, "name": "标准课时包", "total_hours": 40, "price": 4000},
            {"id": 2, "name": "进阶课时包", "total_hours": 80, "price": 7200},
            {"id": 3, "name": "VIP 课时包", "total_hours": 120, "price": 9600},
        ]
        self.student_lesson_packages = [
            {"id": 1, "student_id": 1, "package_id": 1, "remaining_hours": 38, "purchased_at": "2026-06-01"},
            {"id": 2, "student_id": 2, "package_id": 2, "remaining_hours": 78, "purchased_at": "2026-06-05"},
            {"id": 3, "student_id": 3, "package_id": 1, "remaining_hours": 38, "purchased_at": "2026-06-10"},
            {"id": 4, "student_id": 4, "package_id": 3, "remaining_hours": 120, "purchased_at": "2026-06-12"},
            {"id": 5, "student_id": 5, "package_id": 1, "remaining_hours": 40, "purchased_at": "2026-06-15"},
        ]
        self.hour_transactions = [
            {"id": 1, "student_id": 1, "session_id": 1, "hours": 2, "type": "deduct", "reason": "出勤扣减", "created_at": "2026-06-18 10:00:00"},
            {"id": 2, "student_id": 2, "session_id": 1, "hours": 2, "type": "deduct", "reason": "迟到扣减", "created_at": "2026-06-18 10:05:00"},
            {"id": 3, "student_id": 3, "session_id": 1, "hours": 2, "type": "deduct", "reason": "缺勤扣减", "created_at": "2026-06-18 10:10:00"},
        ]

    def next_id(self, collection):
        values = getattr(self, collection)
        return max([item["id"] for item in values], default=0) + 1

    def get_student_package(self, student_id):
        return next(
            (item for item in self.student_lesson_packages if item["student_id"] == student_id),
            None,
        )

    def get_course_duration(self, course_id):
        course = next((item for item in self.courses if item["id"] == course_id), None)
        return course["duration"] if course else 2

    def deduct_hours(self, student_id, session_id, hours, reason):
        package = self.get_student_package(student_id)
        if not package:
            return None
        if package["remaining_hours"] < hours:
            return None
        package["remaining_hours"] -= hours
        transaction = {
            "id": self.next_id("hour_transactions"),
            "student_id": student_id,
            "session_id": session_id,
            "hours": hours,
            "type": "deduct",
            "reason": reason,
            "created_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        }
        self.hour_transactions.append(transaction)
        return package

    def refund_hours(self, student_id, session_id, hours, reason):
        package = self.get_student_package(student_id)
        if not package:
            return None
        package_def = next((p for p in self.lesson_packages if p["id"] == package["package_id"]), None)
        total_hours = package_def["total_hours"] if package_def else 0
        max_refundable = total_hours - package["remaining_hours"]
        if max_refundable <= 0:
            return None
        actual_refund = min(hours, max_refundable)
        package["remaining_hours"] += actual_refund
        transaction = {
            "id": self.next_id("hour_transactions"),
            "student_id": student_id,
            "session_id": session_id,
            "hours": actual_refund,
            "type": "refund",
            "reason": reason,
            "created_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        }
        self.hour_transactions.append(transaction)
        return package

    def snapshot(self):
        return deepcopy(
            {
                "classes": self.classes,
                "courses": self.courses,
                "schedule": self.schedule,
                "attendance": self.attendance,
                "lesson_packages": self.lesson_packages,
                "student_lesson_packages": self.student_lesson_packages,
                "hour_transactions": self.hour_transactions,
            }
        )


store = TrainingStore()
