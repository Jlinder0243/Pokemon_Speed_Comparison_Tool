import { useEffect, useState } from "react";
import TeamBuilder from "./components/TeamBuilder";
import SpeedComparison from "./components/SpeedComparison";

const TABS = [
  { id: "teams", label: "My Teams" },
  { id: "speed", label: "Speed Comparison" },
];

export default function App() {
  const [tab, setTab] = useState("teams");
  const [isDark, setIsDark] = useState(() => localStorage.getItem("theme") !== "light");

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    localStorage.setItem("theme", isDark ? "dark" : "light");
  }, [isDark]);

  return (
    <div className="h-screen flex flex-col bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100">
      <header className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 px-6 py-4 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-red-400 tracking-tight">
            Pokemon Champions — Spread Dex
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">Regulation M-A</p>
        </div>
        <button
          onClick={() => setIsDark((v) => !v)}
          className="text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors mt-1"
        >
          {isDark ? "light" : "dark"}
        </button>
      </header>

      <nav className="bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 px-6">
        <div className="flex gap-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                tab === t.id
                  ? "border-red-400 text-red-400"
                  : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </nav>

      <main className="flex-1 min-h-0 flex flex-col p-6 w-full overflow-auto">
        {tab === "teams" && <TeamBuilder />}
        {tab === "speed" && <SpeedComparison />}
      </main>
    </div>
  );
}
