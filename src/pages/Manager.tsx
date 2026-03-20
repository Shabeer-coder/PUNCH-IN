import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  getCurrentUser, getEmployees, getRecordsForDate, getRecordsForMonth,
  formatTime, getDuration, generateReport, getTodayStr, logout,
  type DayRecord,
} from "@/lib/storage";
import { LogOut, Calendar, Users, BarChart3 } from "lucide-react";

const Manager = () => {
  const navigate = useNavigate();
  const name = getCurrentUser();
  const [tab, setTab] = useState<"daily" | "monthly">("daily");
  const [selectedDate, setSelectedDate] = useState(getTodayStr());
  const [selectedMonth, setSelectedMonth] = useState(getTodayStr().slice(0, 7));
  const [selectedEmployee, setSelectedEmployee] = useState("");
  const [dailyRecords, setDailyRecords] = useState<DayRecord[]>([]);
  const [monthlyRecords, setMonthlyRecords] = useState<DayRecord[]>([]);
  const [expandedReport, setExpandedReport] = useState<string | null>(null);

  const employees = getEmployees();

  useEffect(() => {
    if (!name) navigate("/");
  }, [name]);

  useEffect(() => {
    setDailyRecords(getRecordsForDate(selectedDate));
  }, [selectedDate]);

  useEffect(() => {
    if (selectedEmployee) {
      setMonthlyRecords(getRecordsForMonth(selectedEmployee, selectedMonth));
    }
  }, [selectedEmployee, selectedMonth]);

  const handleLogout = () => { logout(); navigate("/"); };

  const getMonthlyStats = () => {
    const workingDays = monthlyRecords.filter(r => r.punchIn).length;
    const totalTasks = monthlyRecords.reduce((acc, r) => acc + r.tasks.reduce((a, t) => a + t.subtasks.filter(s => s.status === "done").length, 0), 0);
    const punchInTimes = monthlyRecords.filter(r => r.punchIn).map(r => new Date(r.punchIn!));
    let avgPunchIn = "--:--";
    if (punchInTimes.length > 0) {
      const avgMs = punchInTimes.reduce((a, d) => a + (d.getHours() * 60 + d.getMinutes()), 0) / punchInTimes.length;
      const h = Math.floor(avgMs / 60);
      const m = Math.round(avgMs % 60);
      avgPunchIn = `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
    }
    return { workingDays, totalTasks, avgPunchIn };
  };

  return (
    <div className="min-h-screen pb-12">
      <header className="sticky top-0 z-10 border-b bg-card/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div>
            <h1 className="text-lg font-bold">Manager View</h1>
            <p className="text-xs text-muted-foreground">Welcome, {name}</p>
          </div>
          <button onClick={handleLogout} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted transition-colors active:scale-95">
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-6 space-y-6">
        {/* Tabs */}
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          <button
            onClick={() => setTab("daily")}
            className={`flex-1 flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-all ${tab === "daily" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            <Calendar className="h-4 w-4" /> Daily Reports
          </button>
          <button
            onClick={() => setTab("monthly")}
            className={`flex-1 flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-all ${tab === "monthly" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            <BarChart3 className="h-4 w-4" /> Monthly Summary
          </button>
        </div>

        {/* Daily */}
        {tab === "daily" && (
          <section className="space-y-4 animate-fade-up">
            <input
              type="date"
              value={selectedDate}
              onChange={e => setSelectedDate(e.target.value)}
              className="rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/30"
            />

            {dailyRecords.length === 0 && (
              <div className="rounded-xl border bg-card p-8 text-center">
                <Users className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">No records for this date.</p>
              </div>
            )}

            {dailyRecords.map(rec => (
              <div key={rec.employeeName} className="rounded-xl border bg-card p-4 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-semibold text-sm">{rec.employeeName}</h3>
                    <div className="flex gap-3 text-xs text-muted-foreground mt-0.5">
                      <span>In: {formatTime(rec.punchIn)}</span>
                      <span>Out: {formatTime(rec.punchOut)}</span>
                      <span>Duration: {getDuration(rec.punchIn, rec.punchOut)}</span>
                    </div>
                  </div>
                  <span className={`text-xs font-semibold ${rec.punchOut ? "text-status-done" : rec.punchIn ? "text-status-progress" : "text-status-idle"}`}>
                    ● {rec.punchOut ? "Completed" : rec.punchIn ? "Working" : "Absent"}
                  </span>
                </div>

                <button
                  onClick={() => setExpandedReport(expandedReport === rec.employeeName ? null : rec.employeeName)}
                  className="text-xs text-primary hover:underline"
                >
                  {expandedReport === rec.employeeName ? "Hide Report" : "View Report"}
                </button>

                {expandedReport === rec.employeeName && (
                  <pre className="mt-3 rounded-lg bg-muted p-3 text-xs leading-relaxed whitespace-pre-wrap font-mono animate-fade-in">
                    {generateReport(rec)}
                  </pre>
                )}
              </div>
            ))}
          </section>
        )}

        {/* Monthly */}
        {tab === "monthly" && (
          <section className="space-y-4 animate-fade-up">
            <div className="flex flex-wrap gap-3">
              <select
                value={selectedEmployee}
                onChange={e => setSelectedEmployee(e.target.value)}
                className="rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/30"
              >
                <option value="">Select employee</option>
                {employees.map(emp => (
                  <option key={emp} value={emp}>{emp}</option>
                ))}
              </select>
              <input
                type="month"
                value={selectedMonth}
                onChange={e => setSelectedMonth(e.target.value)}
                className="rounded-lg border border-input bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/30"
              />
            </div>

            {selectedEmployee ? (
              <div className="rounded-xl border bg-card p-5 shadow-sm">
                <h3 className="font-semibold mb-4">{selectedEmployee} — {selectedMonth}</h3>
                {(() => {
                  const stats = getMonthlyStats();
                  return (
                    <div className="grid grid-cols-3 gap-4 text-center">
                      <div className="rounded-lg bg-muted p-4">
                        <p className="text-2xl font-bold tabular-nums">{stats.workingDays}</p>
                        <p className="text-xs text-muted-foreground mt-1">Working Days</p>
                      </div>
                      <div className="rounded-lg bg-muted p-4">
                        <p className="text-2xl font-bold tabular-nums">{stats.avgPunchIn}</p>
                        <p className="text-xs text-muted-foreground mt-1">Avg Punch In</p>
                      </div>
                      <div className="rounded-lg bg-muted p-4">
                        <p className="text-2xl font-bold tabular-nums">{stats.totalTasks}</p>
                        <p className="text-xs text-muted-foreground mt-1">Tasks Done</p>
                      </div>
                    </div>
                  );
                })()}

                {monthlyRecords.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Day-by-day</h4>
                    {monthlyRecords.map(rec => (
                      <div key={rec.date} className="flex items-center justify-between rounded-lg bg-background border px-3 py-2 text-sm">
                        <span className="font-medium tabular-nums">{rec.date}</span>
                        <div className="flex gap-3 text-xs text-muted-foreground">
                          <span>{formatTime(rec.punchIn)}</span>
                          <span>→</span>
                          <span>{formatTime(rec.punchOut)}</span>
                          <span className="font-medium text-foreground">{getDuration(rec.punchIn, rec.punchOut)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border bg-card p-8 text-center">
                <BarChart3 className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">Select an employee to view summary.</p>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};

export default Manager;
