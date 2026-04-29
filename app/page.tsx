import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-col items-center justify-center min-h-screen px-6 text-center">
      <div className="mb-6 text-5xl">🏆</div>
      <h1 className="text-4xl font-bold text-slate-900 mb-3">SportsHub</h1>
      <p className="text-lg text-slate-500 max-w-sm mb-8">
        All your kids&apos; game schedules from GameChanger and Crossbar — in one place.
      </p>
      <div className="flex gap-3">
        <Link
          href="/signup"
          className="px-6 py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition-colors"
        >
          Get started
        </Link>
        <Link
          href="/login"
          className="px-6 py-3 bg-white text-slate-700 border border-slate-200 rounded-xl font-semibold hover:bg-slate-50 transition-colors"
        >
          Log in
        </Link>
      </div>
      <div className="mt-16 grid grid-cols-3 gap-8 text-sm text-slate-500 max-w-lg">
        <div>
          <div className="text-2xl mb-2">📅</div>
          <p>Unified calendar from all your apps</p>
        </div>
        <div>
          <div className="text-2xl mb-2">🔄</div>
          <p>Auto-syncs every 15 minutes</p>
        </div>
        <div>
          <div className="text-2xl mb-2">📍</div>
          <p>Locations, times &amp; descriptions</p>
        </div>
      </div>
    </main>
  );
}
