import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  getCurrentUser, getTodayStr, getOrCreateRecord, punchIn, punchOut,
  addMainTask, deleteMainTask, editMainTask, addSubtask, setSubtaskStatus,
  deleteSubtask, editSubtask, generateReport, hasUnfinishedTasks, formatTime,
  getDuration, getRecord, logout,
  type DayRecord, type MainTask, type SubtaskStatus,
} from "@/lib/storage";
import {
  LogOut, Clock, Plus, Trash2, Pencil, Check, X, ChevronDown, ChevronRight, Copy,
} from "lucide-react";
import { toast } from "sonner";

const Dashboard = () => {
  const navigate = useNavigate();
  const name = getCurrentUser();
  const today = getTodayStr();

  const [record, setRecord] = useState<DayRecord | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newSubtaskTitles, setNewSubtaskTitles] = useState<Record<string, string>>({});
  const [editingTask, setEditingTask] = useState<string | null>(null);
  const [editingSubtask, setEditingSubtask] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [showReport, setShowReport] = useState(false);
  const [elapsed, setElapsed] = useState("");

  useEffect(() => {
    if (!name) { navigate("/"); return; }
    reload();
  }, [name]);

  const reload = useCallback(() => {
    if (!name) return;
    const r = getOrCreateRecord(name, today);
    setRecord(r);
  }, [name, today]);

  // Live timer
  useEffect(() => {
    if (!record?.punchIn || record.punchOut) return;
    const id = setInterval(() => {
      setElapsed(getDuration(record.punchIn, null));
    }, 10000);
    setElapsed(getDuration(record.punchIn, null));
    return () => clearInterval(id);
  }, [record?.punchIn, record?.punchOut]);

  if (!name || !record) return null;

  const status = !record.punchIn ? "Not Punched In" : record.punchOut ? "Completed" : "Working";
  const statusColor = !record.punchIn ? "text-status-idle" : record.punchOut ? "text-status-done" : "text-status-progress";

  const handlePunchIn = () => { punchIn(name); reload(); toast.success("Punched in!"); };
  const handlePunchOut = () => {
    const fresh = getRecord(name, today);
    if (fresh && hasUnfinishedTasks(fresh)) {
      toast.warning("You have unfinished tasks! Mark them done or continue working.");
      return;
    }
    punchOut(name); reload(); toast.success("Punched out!");
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    addMainTask(name, today, newTaskTitle.trim());
    setNewTaskTitle("");
    reload();
  };

  const handleAddSubtask = (taskId: string) => {
    const title = newSubtaskTitles[taskId]?.trim();
    if (!title) return;
    addSubtask(name, today, taskId, title);
    setNewSubtaskTitles(p => ({ ...p, [taskId]: "" }));
    reload();
  };

  const toggleExpand = (id: string) => {
    setExpandedTasks(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const startEditTask = (t: MainTask) => {
    setEditingTask(t.id);
    setEditValue(t.title);
  };

  const saveEditTask = (taskId: string) => {
    if (editValue.trim()) editMainTask(name, today, taskId, editValue.trim());
    setEditingTask(null);
    reload();
  };

  const startEditSubtask = (subtaskId: string, currentTitle: string) => {
    setEditingSubtask(subtaskId);
    setEditValue(currentTitle);
  };

  const saveEditSubtask = (taskId: string, subtaskId: string) => {
    if (editValue.trim()) editSubtask(name, today, taskId, subtaskId, editValue.trim());
    setEditingSubtask(null);
    reload();
  };

  const reportText = generateReport(record);

  const handleCopyReport = () => {
    navigator.clipboard.writeText(reportText);
    toast.success("Report copied!");
  };

  const handleLogout = () => { logout(); navigate("/"); };

  return (
    <div className="min-h-screen pb-12">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b bg-card/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div>
            <h1 className="text-lg font-bold leading-tight">{name}</h1>
            <p className="text-xs text-muted-foreground">{new Date().toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`text-xs font-semibold ${statusColor}`}>● {status}</span>
            <button onClick={handleLogout} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted transition-colors active:scale-95">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pt-6 space-y-6">
        {/* Punch Card */}
        <section className="rounded-xl border bg-card p-5 shadow-sm animate-fade-up">
          <div className="flex items-center gap-2 mb-4">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <h2 className="font-semibold text-sm">Attendance</h2>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center text-sm mb-4">
            <div>
              <p className="text-muted-foreground text-xs mb-1">Punch In</p>
              <p className="font-semibold tabular-nums">{formatTime(record.punchIn)}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs mb-1">Punch Out</p>
              <p className="font-semibold tabular-nums">{formatTime(record.punchOut)}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs mb-1">Duration</p>
              <p className="font-semibold tabular-nums">
                {record.punchOut ? getDuration(record.punchIn, record.punchOut) : record.punchIn ? elapsed : "0h 0m"}
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handlePunchIn}
              disabled={!!record.punchIn}
              className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-semibold text-primary-foreground transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-30 disabled:pointer-events-none"
            >
              Punch In
            </button>
            <button
              onClick={handlePunchOut}
              disabled={!record.punchIn || !!record.punchOut}
              className="flex-1 rounded-lg border border-primary py-2.5 text-sm font-semibold text-primary transition-all hover:bg-primary/5 active:scale-[0.98] disabled:opacity-30 disabled:pointer-events-none"
            >
              Punch Out
            </button>
          </div>
        </section>

        {/* Tasks */}
        <section className="rounded-xl border bg-card p-5 shadow-sm animate-fade-up" style={{ animationDelay: "80ms" }}>
          <h2 className="font-semibold text-sm mb-4">Tasks</h2>

          {/* Add task form */}
          {record.punchIn && !record.punchOut && (
            <form onSubmit={handleAddTask} className="flex gap-2 mb-4">
              <input
                value={newTaskTitle}
                onChange={e => setNewTaskTitle(e.target.value)}
                placeholder="Add main task..."
                className="flex-1 rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/30 placeholder:text-muted-foreground"
              />
              <button type="submit" disabled={!newTaskTitle.trim()} className="rounded-lg bg-primary px-3 py-2 text-primary-foreground transition-all hover:brightness-110 active:scale-95 disabled:opacity-30">
                <Plus className="h-4 w-4" />
              </button>
            </form>
          )}

          {record.tasks.length === 0 && (
            <p className="text-sm text-muted-foreground py-6 text-center">No tasks yet. Punch in and add your first task.</p>
          )}

          <div className="space-y-3">
            {record.tasks.map(task => {
              const isExpanded = expandedTasks.has(task.id);
              const doneCount = task.subtasks.filter(s => s.status === "done").length;
              const total = task.subtasks.length;

              return (
                <div key={task.id} className="rounded-lg border bg-background overflow-hidden">
                  {/* Task header */}
                  <div className="flex items-center gap-2 px-3 py-2.5">
                    <button onClick={() => toggleExpand(task.id)} className="text-muted-foreground hover:text-foreground transition-colors">
                      {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </button>

                    {editingTask === task.id ? (
                      <div className="flex flex-1 items-center gap-1">
                        <input value={editValue} onChange={e => setEditValue(e.target.value)} className="flex-1 rounded border px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-ring/30" autoFocus onKeyDown={e => e.key === "Enter" && saveEditTask(task.id)} />
                        <button onClick={() => saveEditTask(task.id)} className="p-1 text-status-done"><Check className="h-3.5 w-3.5" /></button>
                        <button onClick={() => setEditingTask(null)} className="p-1 text-muted-foreground"><X className="h-3.5 w-3.5" /></button>
                      </div>
                    ) : (
                      <>
                        <span className="flex-1 text-sm font-medium">🔹 {task.title}</span>
                        {total > 0 && (
                          <span className={`text-xs font-medium tabular-nums ${doneCount === total ? "text-status-done" : "text-muted-foreground"}`}>
                            {doneCount}/{total}
                          </span>
                        )}
                        {!record.punchOut && (
                          <div className="flex items-center gap-0.5">
                            <button onClick={() => startEditTask(task)} className="p-1 text-muted-foreground hover:text-foreground transition-colors"><Pencil className="h-3.5 w-3.5" /></button>
                            <button onClick={() => { deleteMainTask(name, today, task.id); reload(); }} className="p-1 text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="h-3.5 w-3.5" /></button>
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Subtasks */}
                  {isExpanded && (
                    <div className="border-t px-3 py-2 space-y-1.5">
                      {task.subtasks.map(sub => {
                        const statusConfig: Record<SubtaskStatus, { bg: string; text: string; label: string }> = {
                          "done": { bg: "bg-status-done", text: "text-white", label: "Done" },
                          "in-progress": { bg: "bg-status-progress", text: "text-white", label: "In Progress" },
                          "paused": { bg: "bg-muted", text: "text-muted-foreground", label: "Paused" },
                        };
                        const cfg = statusConfig[sub.status];

                        return (
                        <div key={sub.id} className="flex items-center gap-2 pl-6 group">
                          {/* Status dropdown */}
                          {!record.punchOut ? (
                            <select
                              value={sub.status}
                              onChange={e => { setSubtaskStatus(name, today, task.id, sub.id, e.target.value as SubtaskStatus); reload(); }}
                              className={`rounded px-1.5 py-0.5 text-[11px] font-semibold border-none outline-none cursor-pointer ${cfg.bg} ${cfg.text}`}
                            >
                              <option value="in-progress">In Progress</option>
                              <option value="paused">Paused</option>
                              <option value="done">Done</option>
                            </select>
                          ) : (
                            <span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${cfg.bg} ${cfg.text}`}>
                              {cfg.label}
                            </span>
                          )}

                          {editingSubtask === sub.id ? (
                            <div className="flex flex-1 items-center gap-1">
                              <input value={editValue} onChange={e => setEditValue(e.target.value)} className="flex-1 rounded border px-2 py-0.5 text-sm outline-none focus:ring-1 focus:ring-ring/30" autoFocus onKeyDown={e => e.key === "Enter" && saveEditSubtask(task.id, sub.id)} />
                              <button onClick={() => saveEditSubtask(task.id, sub.id)} className="p-0.5 text-status-done"><Check className="h-3 w-3" /></button>
                              <button onClick={() => setEditingSubtask(null)} className="p-0.5 text-muted-foreground"><X className="h-3 w-3" /></button>
                            </div>
                          ) : (
                            <>
                              <span className={`flex-1 text-sm ${sub.status === "done" ? "line-through text-muted-foreground" : sub.status === "paused" ? "text-muted-foreground italic" : ""}`}>
                                {sub.title}
                              </span>
                              {!record.punchOut && (
                                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button onClick={() => startEditSubtask(sub.id, sub.title)} className="p-0.5 text-muted-foreground hover:text-foreground"><Pencil className="h-3 w-3" /></button>
                                  <button onClick={() => { deleteSubtask(name, today, task.id, sub.id); reload(); }} className="p-0.5 text-muted-foreground hover:text-destructive"><Trash2 className="h-3 w-3" /></button>
                                </div>
                              )}
                            </>
                          )}
                        </div>
                        );
                      })}

                      {/* Add subtask */}
                      {!record.punchOut && (
                        <div className="flex items-center gap-2 pl-6 pt-1">
                          <input
                            value={newSubtaskTitles[task.id] || ""}
                            onChange={e => setNewSubtaskTitles(p => ({ ...p, [task.id]: e.target.value }))}
                            placeholder="Add subtask..."
                            className="flex-1 rounded border border-input bg-card px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-ring/30 placeholder:text-muted-foreground"
                            onKeyDown={e => e.key === "Enter" && handleAddSubtask(task.id)}
                          />
                          <button onClick={() => handleAddSubtask(task.id)} disabled={!newSubtaskTitles[task.id]?.trim()} className="p-1 text-primary disabled:opacity-30">
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Daily Report */}
        {record.punchOut && (
          <section className="rounded-xl border bg-card p-5 shadow-sm animate-fade-up" style={{ animationDelay: "160ms" }}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold text-sm">Daily Report</h2>
              <div className="flex gap-2">
                <button onClick={handleCopyReport} className="flex items-center gap-1.5 rounded-md bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/15 transition-colors active:scale-95">
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
                <button onClick={() => setShowReport(!showReport)} className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                  {showReport ? "Hide" : "Show"}
                </button>
              </div>
            </div>
            {showReport && (
              <pre className="rounded-lg bg-muted p-4 text-xs leading-relaxed whitespace-pre-wrap overflow-x-auto font-mono">{reportText}</pre>
            )}
          </section>
        )}
      </main>
    </div>
  );
};

export default Dashboard;
