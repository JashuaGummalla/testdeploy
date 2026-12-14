import { AlertCircle, ArrowRight, ExternalLink, Loader2, Search, X } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { ResultSheet } from './components/ResultSheet';
import type { ResultsApiError, SemesterResultData } from './types/results';

const DEFAULT_HELDSLNO = '82';
const RECENT_STORAGE_KEY = 'aec_recent_roll_numbers_v1';
const MAX_RECENT_ITEMS = 6;

interface RecentLookup {
  rollno: string;
  heldslno: string;
  studentName?: string;
}

function loadRecentLookups(): RecentLookup[] {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is RecentLookup =>
        Boolean(item) && typeof item.rollno === 'string' && typeof item.heldslno === 'string'
    );
  } catch {
    return [];
  }
}

function saveRecentLookups(items: RecentLookup[]): void {
  try {
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(items.slice(0, MAX_RECENT_ITEMS)));
  } catch {
    // Ignore storage quota errors
  }
}

function extractParamsFromInput(rawValue: string): { rollno: string; heldslno?: string } {
  const trimmed = rawValue.trim();
  if (trimmed.includes('rollno=') || trimmed.startsWith('http')) {
    try {
      const normalizedUrl = trimmed.startsWith('http') ? trimmed : `https://info.aec.edu.in/${trimmed}`;
      const parsed = new URL(normalizedUrl);
      const roll = parsed.searchParams.get('rollno');
      const held = parsed.searchParams.get('heldslno');
      if (roll) {
        return {
          rollno: roll.trim().toUpperCase(),
          heldslno: held ? held.trim() : undefined,
        };
      }
    } catch {
      // Fall back to direct roll number cleaning
    }
  }
  return { rollno: trimmed.toUpperCase() };
}

function buildOfficialPortalUrl(rollno: string, heldslno: string): string {
  const cleanRoll = rollno.trim().toUpperCase();
  const cleanHeld = heldslno.trim() || DEFAULT_HELDSLNO;
  if (!cleanRoll) {
    return 'https://info.aec.edu.in/UnivExams/Results';
  }
  return `https://info.aec.edu.in/UnivExams/Results?rollno=${encodeURIComponent(cleanRoll)}&heldslno=${encodeURIComponent(cleanHeld)}`;
}

export default function App() {
  const initialParams = (() => {
    const params = new URLSearchParams(window.location.search);
    const r = params.get('rollno')?.trim().toUpperCase() || '';
    const h = params.get('heldslno')?.trim() || DEFAULT_HELDSLNO;
    return { rollno: r, heldslno: h };
  })();

  const [rollInput, setRollInput] = useState<string>(initialParams.rollno);
  const [heldslnoInput, setHeldslnoInput] = useState<string>(initialParams.heldslno);
  const [resultData, setResultData] = useState<SemesterResultData | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(initialParams.rollno));
  const [errorState, setErrorState] = useState<{
    message: string;
    sourceUrl?: string;
  } | null>(null);
  const [recentLookups, setRecentLookups] = useState<RecentLookup[]>(() => loadRecentLookups());

  const inputRef = useRef<HTMLInputElement>(null);

  const fetchResults = useCallback(async (rollno: string, heldslno: string) => {
    const cleanRoll = rollno.trim().toUpperCase();
    const cleanHeld = heldslno.trim() || DEFAULT_HELDSLNO;

    if (!cleanRoll) {
      setErrorState({ message: 'Enter a roll number to view results.' });
      setResultData(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorState(null);

    try {
      const url = new URL('/api/results', window.location.origin);
      url.searchParams.set('rollno', cleanRoll);
      url.searchParams.set('heldslno', cleanHeld);

      const response = await fetch(url.toString());
      const payload = (await response.json()) as SemesterResultData | ResultsApiError;

      if (!response.ok || 'error' in payload) {
        const errPayload = payload as ResultsApiError;
        setResultData(null);
        setErrorState({
          message: errPayload.error || 'No examination results found.',
          sourceUrl: errPayload.sourceUrl || buildOfficialPortalUrl(cleanRoll, cleanHeld),
        });
        return;
      }

      setResultData(payload);

      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('rollno', payload.hallticketNo);
      nextUrl.searchParams.set('heldslno', payload.heldslno);
      window.history.replaceState({}, '', nextUrl.toString());

      setRecentLookups((prev) => {
        const filtered = prev.filter(
          (item) => !(item.rollno === payload.hallticketNo && item.heldslno === payload.heldslno)
        );
        const updated: RecentLookup[] = [
          {
            rollno: payload.hallticketNo,
            heldslno: payload.heldslno,
            studentName: payload.studentName,
          },
          ...filtered,
        ].slice(0, MAX_RECENT_ITEMS);
        saveRecentLookups(updated);
        return updated;
      });
    } catch {
      setResultData(null);
      setErrorState({
        message: 'Unable to reach the results service. Please check your connection and try again.',
        sourceUrl: buildOfficialPortalUrl(cleanRoll, cleanHeld),
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialParams.rollno) {
      void fetchResults(initialParams.rollno, initialParams.heldslno);
    }
  }, [fetchResults, initialParams.heldslno, initialParams.rollno]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const extracted = extractParamsFromInput(rollInput);
    const nextRoll = extracted.rollno;
    const nextHeld = extracted.heldslno || heldslnoInput.trim() || DEFAULT_HELDSLNO;
    setRollInput(nextRoll);
    setHeldslnoInput(nextHeld);
    void fetchResults(nextRoll, nextHeld);
  };

  const handleRollInputChange = (value: string) => {
    if (value.includes('rollno=') || value.startsWith('http')) {
      const extracted = extractParamsFromInput(value);
      setRollInput(extracted.rollno);
      if (extracted.heldslno) {
        setHeldslnoInput(extracted.heldslno);
      }
      return;
    }
    setRollInput(value.toUpperCase());
  };

  const handleClearRoll = () => {
    setRollInput('');
    inputRef.current?.focus();
  };

  const handleSelectRecent = (item: RecentLookup) => {
    setRollInput(item.rollno);
    setHeldslnoInput(item.heldslno);
    void fetchResults(item.rollno, item.heldslno);
  };

  const handleClearRecent = () => {
    setRecentLookups([]);
    saveRecentLookups([]);
  };

  const activePortalUrl = buildOfficialPortalUrl(rollInput, heldslnoInput);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-slate-900">
      {/* Top Navigation Bar (3-zone contract, compact on mobile & desktop) */}
      <header className="bg-white border-b border-slate-200 no-print">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center justify-between gap-8">
          <a
            href="/"
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            AEC Exam Results
          </a>

          <nav
            aria-label="Page sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#lookup"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Roll Lookup
            </a>
            <a
              href="#marksheet"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Marksheet
            </a>
            <a
              href="#grade-scale"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Grade Scale
            </a>
          </nav>

          <div className="shrink-0">
            <a
              href={activePortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <span>Official Portal</span>
              <ExternalLink className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
        {/* Roll Number Lookup Box */}
        <section
          id="lookup"
          aria-labelledby="lookup-heading"
          className="bg-white border border-slate-200 rounded-2xl shadow-xs p-5 sm:p-8 no-print"
        >
          <div className="max-w-2xl">
            <h1
              id="lookup-heading"
              className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]"
            >
              Semester Results Lookup
            </h1>
            <p className="mt-1.5 text-sm sm:text-base text-slate-600">
              Enter a roll number or paste an examination link to view grades, credits, and SGPA.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4 items-end">
              {/* Roll Number Input Box */}
              <div className="sm:col-span-7">
                <label
                  htmlFor="rollno-input"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Roll Number
                </label>
                <div className="relative flex items-center">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    ref={inputRef}
                    id="rollno-input"
                    name="rollno"
                    type="text"
                    inputMode="text"
                    autoCapitalize="characters"
                    autoComplete="off"
                    spellCheck={false}
                    value={rollInput}
                    onChange={(e) => handleRollInputChange(e.target.value)}
                    placeholder="Enter roll number"
                    className="w-full min-h-[48px] pl-10 pr-11 py-2.5 text-base font-mono font-semibold uppercase tracking-wide text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-400 placeholder:font-normal placeholder:normal-case focus:outline-none focus:border-[#0F4C81] focus:ring-3 focus:ring-[#0F4C81]/15 transition-colors"
                  />
                  {rollInput.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearRoll}
                      aria-label="Clear roll number"
                      className="absolute right-1 min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Exam Session ID */}
              <div className="sm:col-span-2">
                <label
                  htmlFor="heldslno-input"
                  className="block text-sm font-semibold text-slate-800 mb-1.5"
                >
                  Exam ID
                </label>
                <input
                  id="heldslno-input"
                  name="heldslno"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={heldslnoInput}
                  onChange={(e) => setHeldslnoInput(e.target.value.replace(/\D/g, ''))}
                  placeholder="82"
                  className="w-full min-h-[48px] px-3.5 py-2.5 text-base font-mono font-medium tabular-nums text-slate-900 bg-white border border-slate-300 rounded-xl placeholder:text-slate-400 focus:outline-none focus:border-[#0F4C81] focus:ring-3 focus:ring-[#0F4C81]/15 transition-colors"
                />
              </div>

              {/* Submit Button */}
              <div className="sm:col-span-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] px-5 py-3 inline-flex items-center justify-center gap-2 bg-[#0F4C81] hover:bg-[#0B3B66] active:scale-[0.99] disabled:opacity-70 text-white text-sm sm:text-base font-semibold rounded-xl transition-all cursor-pointer whitespace-nowrap"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Fetching...</span>
                    </>
                  ) : (
                    <>
                      <span>View Results</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Recent / Quick Switcher */}
          {recentLookups.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500 mr-1">Recent:</span>
              {recentLookups.map((item) => {
                const isActive =
                  resultData?.hallticketNo === item.rollno && resultData?.heldslno === item.heldslno;
                return (
                  <button
                    key={`${item.rollno}-${item.heldslno}`}
                    type="button"
                    onClick={() => handleSelectRecent(item)}
                    className={`min-h-[38px] px-3 py-1.5 text-xs font-mono tabular-nums font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[#0F4C81] text-white border-[#0F4C81]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                    title={item.studentName || item.rollno}
                  >
                    {item.rollno}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleClearRecent}
                className="min-h-[38px] px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors cursor-pointer whitespace-nowrap ml-auto"
              >
                Clear
              </button>
            </div>
          )}
        </section>

        {/* Loading State */}
        {loading && (
          <div
            aria-busy="true"
            aria-label="Loading semester results"
            className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6 animate-pulse"
          >
            <div className="space-y-2">
              <div className="h-6 w-2/3 sm:w-1/2 bg-slate-200 rounded" />
              <div className="h-4 w-48 bg-slate-100 rounded" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="h-16 bg-slate-100 rounded-xl" />
              <div className="h-16 bg-slate-100 rounded-xl" />
              <div className="h-16 bg-slate-100 rounded-xl" />
              <div className="h-16 bg-slate-100 rounded-xl" />
            </div>
            <div className="space-y-3 pt-2">
              <div className="h-12 bg-slate-100 rounded-lg" />
              <div className="h-12 bg-slate-100 rounded-lg" />
              <div className="h-12 bg-slate-100 rounded-lg" />
              <div className="h-12 bg-slate-100 rounded-lg" />
            </div>
          </div>
        )}

        {/* Error / Not Found State */}
        {!loading && errorState && (
          <section
            role="alert"
            className="bg-white border border-red-200 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
          >
            <div className="flex items-start gap-3.5">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">Results Unavailable</h2>
                <p className="mt-1 text-sm text-slate-600">{errorState.message}</p>
              </div>
            </div>

            {errorState.sourceUrl && (
              <a
                href={errorState.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <span>Check Official Link</span>
                <ExternalLink className="w-4 h-4 text-slate-500" aria-hidden="true" />
              </a>
            )}
          </section>
        )}

        {/* Initial Empty State */}
        {!loading && !errorState && !resultData && (
          <section
            id="marksheet"
            className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 text-center"
          >
            <h2 className="text-base sm:text-lg font-semibold text-slate-900">
              Ready to Check Your Results
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
              Type your hallticket / roll number in the box above and tap View Results to load your semester marksheet.
            </p>
          </section>
        )}

        {/* Result Marksheet */}
        {!loading && resultData && <ResultSheet data={resultData} />}

        {/* Reference Grade Scale */}
        <section
          id="grade-scale"
          className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 no-print"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-4">
            <h2 className="text-sm font-semibold text-slate-900">Grade Point Reference</h2>
            <span className="text-xs text-slate-500">
              SGPA = Sum(Credits × Grade Points) / Total Credits
            </span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 text-center">
            {[
              { grade: 'O', pts: '10' },
              { grade: 'A+', pts: '9' },
              { grade: 'A', pts: '8' },
              { grade: 'B+', pts: '7' },
              { grade: 'B', pts: '6' },
              { grade: 'C', pts: '5' },
              { grade: 'P', pts: '4' },
              { grade: 'F / AB', pts: '0' },
            ].map((item) => (
              <div
                key={item.grade}
                className="py-2.5 px-2 bg-slate-50 border border-slate-200/80 rounded-xl"
              >
                <div className="text-sm font-bold font-mono text-slate-900">{item.grade}</div>
                <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                  {item.pts} pts
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-slate-200 bg-white py-5 no-print">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>AEC Semester Results Viewer</span>
          <a
            href={activePortalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-slate-800 transition-colors"
          >
            Source: info.aec.edu.in/UnivExams/Results
          </a>
        </div>
      </footer>
    </div>
  );
}
