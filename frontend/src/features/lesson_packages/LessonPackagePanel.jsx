import { Layers, PackagePlus, Clock, TrendingUp, TrendingDown } from "lucide-react";
import { useState } from "react";
import { SectionHeader } from "../../components/SectionHeader";
import { StatCard } from "../../components/StatCard";

const txTypeLabels = {
  deduct: "扣减",
  refund: "退还",
};

export function LessonPackagePanel({
  lessonPackages,
  studentPackages,
  transactions,
  classes,
  studentMap,
  onCreatePackage,
  onAssignPackage,
}) {
  const [packageForm, setPackageForm] = useState({ name: "", total_hours: 40, price: 4000 });
  const [assignForm, setAssignForm] = useState({ student_id: "", package_id: "" });
  const [lastAssignResult, setLastAssignResult] = useState(null);

  const totalSoldHours = studentPackages.reduce((sum, item) => sum + item.total_hours, 0);
  const totalUsedHours = studentPackages.reduce((sum, item) => sum + item.used_hours, 0);
  const totalRemainingHours = studentPackages.reduce((sum, item) => sum + item.remaining_hours, 0);
  const totalPackagesValue = studentPackages.reduce((sum, item) => {
    const pkg = lessonPackages.find((p) => p.id === item.package_id);
    return sum + (pkg ? pkg.price : 0);
  }, 0);

  function allStudents() {
    const list = [];
    classes.forEach((item) => {
      item.students.forEach((student) => {
        list.push({ ...student, className: item.name });
      });
    });
    return list;
  }

  async function submitPackage(event) {
    event.preventDefault();
    await onCreatePackage(packageForm);
    setPackageForm({ name: "", total_hours: 40, price: 4000 });
  }

  async function submitAssign(event) {
    event.preventDefault();
    if (!assignForm.student_id || !assignForm.package_id) return;
    const result = await onAssignPackage({
      student_id: Number(assignForm.student_id),
      package_id: Number(assignForm.package_id),
    });
    if (result) {
      setLastAssignResult(result);
      setTimeout(() => setLastAssignResult(null), 6000);
    }
    setAssignForm({ student_id: "", package_id: "" });
  }

  function getStudentPackageInfo(studentId) {
    return studentPackages.find((item) => item.student_id === studentId);
  }

  return (
    <section className="module">
      <div className="metrics-grid">
        <StatCard label="已售总课时" value={`${totalSoldHours} h`} helper="所有学员购买课时总和" />
        <StatCard label="已消耗课时" value={`${totalUsedHours} h`} helper="学员已上课时" />
        <StatCard label="剩余课时池" value={`${totalRemainingHours} h`} helper="学员可用课时" />
        <StatCard label="课时包销售额" value={`¥${totalPackagesValue}`} helper="已售出课时包总价" />
      </div>

      <div className="two-column">
        <form className="panel" onSubmit={submitPackage}>
          <SectionHeader eyebrow="Package" title="新增课时包" />
          <div className="form-grid">
            <label>
              课时包名称
              <input
                required
                value={packageForm.name}
                onChange={(event) => setPackageForm({ ...packageForm, name: event.target.value })}
                placeholder="例如 标准课时包"
              />
            </label>
            <label>
              包含课时
              <input
                min="1"
                type="number"
                required
                value={packageForm.total_hours}
                onChange={(event) => setPackageForm({ ...packageForm, total_hours: Number(event.target.value) })}
              />
            </label>
            <label>
              售价（元）
              <input
                min="0"
                type="number"
                required
                value={packageForm.price}
                onChange={(event) => setPackageForm({ ...packageForm, price: Number(event.target.value) })}
              />
            </label>
          </div>
          <button className="primary-action" type="submit">
            <Layers size={18} />
            创建课时包
          </button>
        </form>

        <form className="panel" onSubmit={submitAssign}>
          <SectionHeader eyebrow="Assign" title="为学员分配课时包" />
          <div className="form-grid">
            <label>
              选择学员
              <select
                required
                value={assignForm.student_id}
                onChange={(event) => setAssignForm({ ...assignForm, student_id: event.target.value })}
              >
                <option value="">选择学员</option>
                {allStudents().map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name}（{student.className}）
                  </option>
                ))}
              </select>
            </label>
            <label>
              选择课时包
              <select
                required
                value={assignForm.package_id}
                onChange={(event) => setAssignForm({ ...assignForm, package_id: event.target.value })}
              >
                <option value="">选择课时包</option>
                {lessonPackages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name}（{pkg.total_hours}课时 - ¥{pkg.price}）
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button className="primary-action" type="submit">
            <PackagePlus size={18} />
            分配课时包
          </button>
          {lastAssignResult?.hour_change && (
            <div
              style={{
                marginTop: 12,
                padding: "10px 14px",
                background: lastAssignResult.hour_change.truncated ? "#fef3f2" : "#ecfdf3",
                border: `1px solid ${lastAssignResult.hour_change.truncated ? "#fecdca" : "#abefc6"}`,
                borderRadius: "8px",
                color: lastAssignResult.hour_change.truncated ? "#b42318" : "#027a48",
                fontSize: "13px",
              }}
            >
              <div style={{ fontWeight: "700", marginBottom: 4 }}>
                {lastAssignResult.hour_change.truncated ? "⚠️ 课时已被截断" : "✅ 分配成功"}
              </div>
              <div style={{ fontSize: "12px", opacity: 0.9 }}>
                {lastAssignResult.hour_change.truncated
                  ? `旧包剩余 ${lastAssignResult.hour_change.old_remaining}h 超过新包总量 ${lastAssignResult.hour_change.new_package_total}h，已自动调整为 ${lastAssignResult.hour_change.new_remaining}h`
                  : `课时变更：${lastAssignResult.hour_change.old_remaining || 0}h → ${lastAssignResult.hour_change.new_remaining}h（新包总量 ${lastAssignResult.hour_change.new_package_total}h）`}
              </div>
            </div>
          )}
        </form>
      </div>

      <div className="table-panel">
        <SectionHeader eyebrow="Student Packages" title="学员课时包明细" />
        <div className="responsive-table">
          <table>
            <thead>
              <tr>
                <th>学员</th>
                <th>班级</th>
                <th>课时包</th>
                <th>总课时</th>
                <th>已用课时</th>
                <th>剩余课时</th>
                <th>购买日期</th>
              </tr>
            </thead>
            <tbody>
              {studentPackages.map((item) => {
                const student = studentMap.get(item.student_id);
                const usagePercent = item.total_hours > 0 ? Math.round((item.used_hours / item.total_hours) * 100) : 0;
                return (
                  <tr key={item.id}>
                    <td>
                      <strong>{student?.name || "未知学员"}</strong>
                      <small>{student?.phone || "-"}</small>
                    </td>
                    <td>{student?.className || "-"}</td>
                    <td>{item.package_name}</td>
                    <td>{item.total_hours} h</td>
                    <td>
                      <span style={{ color: usagePercent > 80 ? "#b42318" : "#0f766e" }}>
                        {item.used_hours} h ({usagePercent}%)
                      </span>
                    </td>
                    <td>
                      <strong style={{ color: item.remaining_hours <= 0 ? "#b42318" : "#0f766e" }}>
                        {item.remaining_hours} h
                      </strong>
                    </td>
                    <td>{item.purchased_at}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="table-panel">
        <SectionHeader eyebrow="Transactions" title="课时变动记录" />
        <div className="responsive-table">
          <table>
            <thead>
              <tr>
                <th>时间</th>
                <th>学员</th>
                <th>类型</th>
                <th>课时</th>
                <th>原因</th>
              </tr>
            </thead>
            <tbody>
              {transactions.slice().reverse().map((item) => {
                const student = studentMap.get(item.student_id);
                return (
                  <tr key={item.id}>
                    <td>{item.created_at}</td>
                    <td>
                      <strong>{student?.name || "未知学员"}</strong>
                      <small>{student?.className || "-"}</small>
                    </td>
                    <td>
                      <span className={`status-pill ${item.type === "deduct" ? "absent" : ""}`}>
                        {item.type === "deduct" ? (
                          <TrendingDown size={12} style={{ marginRight: 4 }} />
                        ) : (
                          <TrendingUp size={12} style={{ marginRight: 4 }} />
                        )}
                        {txTypeLabels[item.type] || item.type}
                      </span>
                    </td>
                    <td>
                      <strong style={{ color: item.type === "deduct" ? "#b42318" : "#0f766e" }}>
                        {item.type === "deduct" ? "-" : "+"}{item.hours} h
                      </strong>
                    </td>
                    <td>{item.reason}</td>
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
