import { CheckCircle2, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { useMemo, useState } from "react";
import { SectionHeader } from "../../components/SectionHeader";

const statusLabels = {
  present: "出勤",
  late: "迟到",
  leave: "请假",
  absent: "缺勤",
};

const statusHourHint = {
  present: "扣课时",
  late: "扣课时",
  leave: "不扣课时",
  absent: "扣课时",
};

const hourChangeStyles = {
  deduct: { bg: "#fef3f2", border: "#fecdca", color: "#b42318", icon: TrendingDown },
  refund: { bg: "#ecfdf3", border: "#abefc6", color: "#027a48", icon: TrendingUp },
  none: { bg: "#f8fafc", border: "#e2e8f0", color: "#475569", icon: Minus },
};

export function AttendancePanel({
  schedule,
  classes,
  attendance,
  studentMap,
  studentPackageMap,
  onRecord,
}) {
  const [sessionId, setSessionId] = useState(schedule[0]?.id || "");
  const [studentId, setStudentId] = useState("");
  const [status, setStatus] = useState("present");
  const [lastResult, setLastResult] = useState(null);

  const selectedSession = schedule.find((item) => item.id === Number(sessionId));
  const students = useMemo(() => {
    if (!selectedSession) return [];
    return (
      classes.find((item) => item.id === selectedSession.class_id)?.students || []
    );
  }, [classes, selectedSession]);

  const selectedStudentPackage = studentPackageMap.get(Number(studentId));

  async function submit(event) {
    event.preventDefault();
    if (!sessionId || !studentId) return;
    const result = await onRecord({
      session_id: Number(sessionId),
      student_id: Number(studentId),
      status,
    });
    if (result) {
      setLastResult(result);
      setTimeout(() => setLastResult(null), 5000);
    }
    setStudentId("");
  }

  function renderHourChange() {
    if (!lastResult?.hour_change) return null;
    const hc = lastResult.hour_change;
    const sc = lastResult.status_change;
    const style = hourChangeStyles[hc.change_type] || hourChangeStyles.none;
    const Icon = style.icon;

    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          padding: "10px 14px",
          background: style.bg,
          border: `1px solid ${style.border}`,
          borderRadius: "8px",
          minWidth: "220px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6, color: style.color, fontWeight: "700", fontSize: "13px" }}>
          <Icon size={14} />
          {sc ? `${sc.old_label} → ${sc.new_label}` : "操作结果"}
        </div>
        <div style={{ fontSize: "12px", color: style.color, marginTop: 4 }}>
          {hc.message}
          {hc.change_type !== "none" && hc.old_remaining !== undefined && (
            <span style={{ marginLeft: 6, opacity: 0.85 }}>
              （{hc.old_remaining}h → {hc.new_remaining}h）
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <section className="module">
      <form className="toolbar-panel" onSubmit={submit}>
        <label>
          课次
          <select value={sessionId} onChange={(event) => setSessionId(event.target.value)}>
            {schedule.map((item) => (
              <option key={item.id} value={item.id}>
                {item.date} · {item.class_name} · {item.course_title}
              </option>
            ))}
          </select>
        </label>
        <label>
          学员
          <select value={studentId} onChange={(event) => setStudentId(event.target.value)}>
            <option value="">选择学员</option>
            {students.map((student) => {
              const pkg = studentPackageMap.get(student.id);
              return (
                <option key={student.id} value={student.id}>
                  {student.name}（剩余 {pkg?.remaining_hours ?? "未购买"} 课时）
                </option>
              );
            })}
          </select>
        </label>
        <label>
          状态
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}（{statusHourHint[value]}）
              </option>
            ))}
          </select>
        </label>
        {selectedStudentPackage && (
          <div style={{ display: "flex", alignItems: "center", padding: "8px 12px", background: "#f0fdfa", borderRadius: "8px", border: "1px solid #99f6e4" }}>
            <span style={{ fontSize: "12px", color: "#0f766e", fontWeight: "700" }}>
              当前剩余：{selectedStudentPackage.remaining_hours} 课时
            </span>
          </div>
        )}
        {renderHourChange()}
        <button className="primary-action" type="submit">
          <CheckCircle2 size={18} />
          保存考勤
        </button>
      </form>

      <div className="table-panel">
        <SectionHeader eyebrow="Attendance" title="考勤记录" />
        <div className="responsive-table">
          <table>
            <thead>
              <tr>
                <th>课程</th>
                <th>学员</th>
                <th>班级</th>
                <th>状态</th>
                <th>剩余课时</th>
              </tr>
            </thead>
            <tbody>
              {attendance.map((record) => {
                const session = schedule.find((item) => item.id === record.session_id);
                const student = studentMap.get(record.student_id);
                const pkg = studentPackageMap.get(record.student_id);
                return (
                  <tr key={record.id}>
                    <td>{session?.course_title || "未知课程"}</td>
                    <td>{student?.name || "未知学员"}</td>
                    <td>{student?.className || session?.class_name || "-"}</td>
                    <td>
                      <span className={`status-pill ${record.status}`}>
                        {statusLabels[record.status] || record.status}
                      </span>
                    </td>
                    <td>
                      {pkg ? (
                        <strong style={{ color: pkg.remaining_hours <= 0 ? "#b42318" : "#0f766e" }}>
                          {pkg.remaining_hours} h
                        </strong>
                      ) : (
                        <span style={{ color: "#69777c" }}>未购买</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
