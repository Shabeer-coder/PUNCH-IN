import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { setCurrentUser } from "@/lib/storage";
import { ClipboardCheck, ArrowRight, Shield } from "lucide-react";

const Login = () => {
  const [name, setName] = useState("");
  const [isManager, setIsManager] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setCurrentUser(trimmed);
    navigate(isManager ? "/manager" : "/dashboard");
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-[-20%] right-[-10%] h-[500px] w-[500px] rounded-full gradient-primary opacity-[0.07] blur-3xl" />
        <div className="absolute bottom-[-15%] left-[-10%] h-[400px] w-[400px] rounded-full gradient-primary opacity-[0.05] blur-3xl" />
      </div>

      <div className="w-full max-w-sm animate-fade-up">
        {/* Logo & Brand */}
        <div className="flex flex-col items-center gap-4 mb-10">
          <div className="relative">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl gradient-primary text-primary-foreground shadow-primary-glow">
              <ClipboardCheck className="h-8 w-8" />
            </div>
            <div className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-status-done flex items-center justify-center">
              <span className="text-[10px] text-white font-bold">✓</span>
            </div>
          </div>
          <div className="text-center">
            <h1 className="text-3xl font-extrabold tracking-tight text-foreground">AttendTrack</h1>
            <p className="text-muted-foreground text-sm mt-1.5">
              Punch in · Track tasks · Generate reports
            </p>
          </div>
        </div>

        {/* Card */}
        <div className="rounded-2xl border bg-card p-6 shadow-card">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="name" className="block text-sm font-semibold mb-2 text-foreground">
                Your Name
              </label>
              <input
                id="name"
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="e.g. Rahul Sharma"
                className="w-full rounded-xl border border-input bg-background px-4 py-3.5 text-sm outline-none transition-all focus:ring-2 focus:ring-ring/30 focus:border-primary/40 placeholder:text-muted-foreground"
                autoFocus
              />
            </div>

            <label className="flex items-center gap-3 cursor-pointer select-none text-sm group p-3 rounded-xl border border-transparent hover:border-border hover:bg-muted/50 transition-all">
              <div className={`flex h-5 w-5 items-center justify-center rounded-md border-2 transition-all ${isManager ? 'gradient-primary border-transparent' : 'border-input'}`}>
                {isManager && <Shield className="h-3 w-3 text-primary-foreground" />}
              </div>
              <div>
                <span className="text-foreground font-medium">Sign in as Manager</span>
                <p className="text-xs text-muted-foreground">Access team reports & analytics</p>
              </div>
            </label>

            <button
              type="submit"
              disabled={!name.trim()}
              className="w-full flex items-center justify-center gap-2 rounded-xl gradient-primary py-3.5 text-sm font-semibold text-primary-foreground transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-40 disabled:pointer-events-none shadow-primary-glow"
            >
              Continue <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-muted-foreground mt-6">
          Simple attendance & task tracking
        </p>
      </div>
    </div>
  );
};

export default Login;
