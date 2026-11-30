import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive ? "bg-brand-50 text-brand-700" : "text-ink-soft hover:bg-slate-50 hover:text-ink"
  }`;

export default function AppHeader() {
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      navigate("/", { replace: true });
    } catch {
      toast("We couldn’t end your session. Please try again.", "error");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-3 px-4 py-2">
        <div className="flex items-center gap-3 sm:gap-7">
          <Link to="/" className="inline-flex shrink-0 items-center gap-2 font-semibold tracking-tight">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">Q</span>
            <span className="text-lg">Quizora</span>
          </Link>
          <nav aria-label="Your learning space" className="flex max-w-[calc(100vw-160px)] items-center gap-1 overflow-x-auto sm:max-w-none">
            <NavLink to="/app" end className={navClass}>Overview</NavLink>
            <NavLink to="/app/documents" className={navClass}>My documents</NavLink>
            <NavLink to="/app/quizzes" className={navClass}>Quizzes</NavLink>
            <NavLink to="/app/analytics" className={navClass}>Insights</NavLink>
          </nav>
        </div>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <ThemeToggle />
          <span className="hidden max-w-40 truncate text-sm text-ink-soft sm:block">{user?.username ?? user?.name}</span>
          <Button variant="ghost" size="sm" onClick={handleSignOut} loading={signingOut} aria-label="Sign out">
            <Icon name="logout" className="h-4 w-4" /><span className="hidden sm:inline">Sign out</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
