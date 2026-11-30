import { Link } from "react-router-dom";

export const Logo = ({ to = "/" }: { to?: string }) => (
  <Link to={to} className="inline-flex items-center gap-2 font-semibold tracking-tight">
    <span className="grid h-7 w-7 place-items-center rounded-lg bg-brand-600 text-sm font-bold text-white">Q</span>
    <span className="text-lg">Quizora</span>
  </Link>
);
