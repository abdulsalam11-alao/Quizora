import { Link, Outlet } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Logo } from "./Logo";
import { Button } from "../ui/Button";
import { ThemeToggle } from "../ui/ThemeToggle";

export default function PublicLayout() {
  const { status } = useAuth();
  const signedIn = status === "authenticated";
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line bg-white/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo />
          <nav className="flex items-center gap-1">
            <ThemeToggle />
            <a href="/#how-it-works" className="hidden px-3 text-sm text-ink-soft hover:text-ink sm:block">How it works</a>
            <a href="/#features" className="hidden px-3 text-sm text-ink-soft hover:text-ink sm:block">Features</a>
            <Link to={signedIn ? "/app" : "/start"}>
              <Button size="sm">{signedIn ? "Go to dashboard" : "Start practising"}</Button>
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-line py-8 text-center text-sm text-ink-faint">
        Quizora is built for practice, not official exams.
      </footer>
    </div>
  );
}
