import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ClipboardCheck, GraduationCap, Users, BookOpen } from "lucide-react";
import { api } from "./services/api";
import { ClassManager } from "./features/classes/ClassManager";
import { ScheduleBoard } from "./features/schedule/ScheduleBoard";
import { AttendancePanel } from "./features/attendance/AttendancePanel";
import { HourStats } from "./features/stats/HourStats";
import { LessonPackagePanel } from "./features/lesson_packages/LessonPackagePanel";

const tabs = [
  { id: "classes", label: "班级管理", icon: Users },
  { id: "schedule", label: "课程表", icon: CalendarDays },
  { id: "attendance", label: "学员考勤", icon: ClipboardCheck },
  { id: "lesson_packages", label: "课时包", icon: BookOpen },
  { id: "stats", label: "课时统计", icon: GraduationCap },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("classes");
  const [classes, setClasses] = useState([]);
  const [courses, setCourses] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [attendance, setAttendance] = useState([]);
  const [stats, setStats] = useState([]);
  const [lessonPackages, setLessonPackages] = useState([]);
  const [studentPackages, setStudentPackages] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const studentMap = useMemo(() => {
    const map = new Map();
    classes.forEach((item) => {
      item.students.forEach((student) => {
        map.set(student.id, { ...student, className: item.name });
      });
    });
    return map;
  }, [classes]);

  const studentPackageMap = useMemo(() => {
    const map = new Map();
    studentPackages.forEach((item) => {
      map.set(item.student_id, item);
    });
    return map;
  }, [studentPackages]);

  async function refreshAll() {
    setError("");
    const [
      classData,
      courseData,
      scheduleData,
      attendanceData,
      statsData,
      packageData,
      studentPackageData,
      transactionData,
    ] = await Promise.all([
      api.getClasses(),
      api.getCourses(),
      api.getSchedule(),
      api.getAttendance(),
      api.getHourStats(),
      api.getLessonPackages(),
      api.getStudentPackages(),
      api.getHourTransactions(),
    ]);
    setClasses(classData);
    setCourses(courseData);
    setSchedule(scheduleData);
    setAttendance(attendanceData);
    setStats(statsData);
    setLessonPackages(packageData);
    setStudentPackages(studentPackageData);
    setTransactions(transactionData);
  }

  useEffect(() => {
    refreshAll()
      .catch(() => setError("后端服务暂不可用，请确认 Flask API 已启动。"))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreateClass(payload) {
    await api.createClass(payload);
    await refreshAll();
  }

  async function handleAddStudent(classId, payload) {
    await api.addStudent(classId, payload);
    await refreshAll();
  }

  async function handleGenerateSchedule(payload) {
    await api.generateSchedule(payload);
    await refreshAll();
  }

  async function handleRecordAttendance(payload) {
    try {
      const result = await api.recordAttendance(payload);
      await refreshAll();
      return result;
    } catch (err) {
      setError("记录考勤失败：学员课时不足或服务异常");
      setTimeout(() => setError(""), 3000);
      return null;
    }
  }

  async function handleCreatePackage(payload) {
    await api.createLessonPackage(payload);
    await refreshAll();
  }

  async function handleAssignPackage(payload) {
    const result = await api.assignPackage(payload);
    await refreshAll();
    return result;
  }

  const ActiveIcon = tabs.find((tab) => tab.id === activeTab)?.icon || Users;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <GraduationCap size={28} />
          <div>
            <strong>培训机构排课系统</strong>
            <span>ClassOps</span>
          </div>
        </div>
        <nav className="nav-tabs" aria-label="主要模块">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                className={activeTab === tab.id ? "active" : ""}
                onClick={() => setActiveTab(tab.id)}
                type="button"
              >
                <Icon size={18} />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div>
            <span className="eyebrow">Training Scheduler</span>
            <h1>
              <ActiveIcon size={30} />
              {tabs.find((tab) => tab.id === activeTab)?.label}
            </h1>
          </div>
          <button className="secondary-action" onClick={refreshAll} type="button">
            刷新数据
          </button>
        </header>

        {error && <div className="notice error">{error}</div>}
        {loading ? (
          <div className="notice">加载业务数据中...</div>
        ) : (
          <>
            {activeTab === "classes" && (
              <ClassManager
                classes={classes}
                lessonPackages={lessonPackages}
                studentPackages={studentPackages}
                onCreateClass={handleCreateClass}
                onAddStudent={handleAddStudent}
              />
            )}
            {activeTab === "schedule" && (
              <ScheduleBoard
                classes={classes}
                courses={courses}
                schedule={schedule}
                onGenerate={handleGenerateSchedule}
              />
            )}
            {activeTab === "attendance" && (
              <AttendancePanel
                schedule={schedule}
                classes={classes}
                attendance={attendance}
                studentMap={studentMap}
                studentPackageMap={studentPackageMap}
                onRecord={handleRecordAttendance}
              />
            )}
            {activeTab === "lesson_packages" && (
              <LessonPackagePanel
                lessonPackages={lessonPackages}
                studentPackages={studentPackages}
                transactions={transactions}
                classes={classes}
                studentMap={studentMap}
                onCreatePackage={handleCreatePackage}
                onAssignPackage={handleAssignPackage}
              />
            )}
            {activeTab === "stats" && <HourStats stats={stats} />}
          </>
        )}
      </main>
    </div>
  );
}
