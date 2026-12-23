"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Search, Sparkles } from "lucide-react";

type OpportunityType = "job" | "internship" | "freelance";
type FilterType = "all" | OpportunityType;

interface SearchIntent {
  search_queries: string[];
  role_summary: string;
  must_have_skills: string[];
}

interface Opportunity {
  title: string;
  company: string;
  url: string;
  snippet: string;
  opportunity_type: OpportunityType;
  match_score: number;
  match_reason: string;
  apply_email: string | null;
}

const EXAMPLES = [
  "Prompt engineering & Next.js remote jobs",
  "AI/ML internships for freshers",
  "Freelance web dev & AI automation gigs",
];

const FILTERS: Array<{ key: FilterType; label: string }> = [
  { key: "all", label: "All" },
  { key: "job", label: "Jobs" },
  { key: "internship", label: "Internships" },
  { key: "freelance", label: "Freelance" },
];

export default function DiscoverPage() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [intent, setIntent] = useState<SearchIntent | null>(null);
  const [results, setResults] = useState<Opportunity[]>([]);
  const [filter, setFilter] = useState<FilterType>("all");
  const [preparingUrl, setPreparingUrl] = useState<string | null>(null);

  const runSearch = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;
    setSearching(true);
    setError(null);
    setFilter("all");

    try {
      const res = await fetch("/api/discover-jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmed }),
      });

      const raw = await res.text();
      let data: {
        intent?: SearchIntent;
        results?: Opportunity[];
        error?: string;
      } | null = null;
      try {
        data = JSON.parse(raw);
      } catch {
        data = null;
      }

      if (!res.ok) {
        setError(data?.error ?? (raw || `Discovery failed (${res.status}).`));
        setSearching(false);
        return;
      }

      setIntent(data?.intent ?? null);
      setResults(data?.results ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network error during discovery."
      );
    } finally {
      setSearching(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearch(prompt);
  };

  const handlePrepareKit = async (item: Opportunity) => {
    setPreparingUrl(item.url);
    setError(null);

    try {
      const res = await fetch("/api/analyze-job", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company: item.company,
          role: item.title,
          job_url: item.url,
          jd_text: `${item.title} at ${item.company} (${item.opportunity_type})\n\n${item.snippet}\n\nFit notes: ${item.match_reason}`,
        }),
      });

      const raw = await res.text();
      let data: { id?: string; error?: string } | null = null;
      try {
        data = JSON.parse(raw);
      } catch {
        data = null;
      }

      if (!res.ok || !data?.id) {
        setError(data?.error ?? (raw || "Failed to prepare application kit."));
        setPreparingUrl(null);
        return;
      }

      router.push(`/jobs/${data.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network error preparing kit."
      );
      setPreparingUrl(null);
    }
  };

  const filteredResults =
    filter === "all"
      ? results
      : results.filter((r) => r.opportunity_type === filter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Universal Discovery
        </h1>
        <p className="text-sm text-neutral-500">
          Describe what you want in English or Hinglish — AI searches live
          jobs, internships, and freelance gigs matched to your Profile Vault.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g., prompt engineering aur next.js ke liye remote jobs, internships aur freelance gigs dhoondh"
            className="flex-1 rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
          />
          <button
            type="submit"
            disabled={searching || !prompt.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-sm border border-black bg-black px-4 py-2 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            <Search className="h-3.5 w-3.5" />
            {searching ? "Discovering..." : "Discover Opportunities"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-neutral-400">Examples:</span>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => {
                setPrompt(ex);
                runSearch(ex);
              }}
              className="rounded-sm border border-neutral-200 px-2.5 py-1 text-xs text-neutral-700 hover:border-black hover:text-black"
            >
              {ex}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <p className="rounded-sm border border-black px-3 py-2 text-xs">
          {error}
        </p>
      )}

      {intent && (
        <div className="space-y-3 rounded-sm border border-neutral-200 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Search Intent
              </span>
              <p className="mt-1 text-sm text-neutral-800">
                {intent.role_summary}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`rounded-sm border px-2.5 py-1 text-xs font-medium ${
                    filter === f.key
                      ? "border-black bg-black text-white"
                      : "border-neutral-200 bg-white text-neutral-700 hover:border-black"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {intent.search_queries.length > 0 && (
            <div className="flex flex-wrap gap-1.5 border-t border-neutral-200 pt-3">
              {intent.search_queries.map((q) => (
                <span
                  key={q}
                  className="rounded-sm border border-neutral-200 bg-neutral-50 px-2 py-0.5 font-mono text-xs text-neutral-600"
                >
                  {q}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {intent && filteredResults.length === 0 && !searching && (
        <div className="rounded-sm border border-neutral-200 p-8 text-sm text-neutral-600">
          No matching opportunities found for this filter. Try another filter or
          broaden your prompt.
        </div>
      )}

      {filteredResults.length > 0 && (
        <div className="grid gap-4">
          {filteredResults.map((item) => (
            <article
              key={item.url}
              className="space-y-3 rounded-sm border border-neutral-200 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-sm border border-neutral-200 px-2 py-0.5 text-xs uppercase tracking-wider text-neutral-700">
                      {item.opportunity_type}
                    </span>
                    <span className="rounded-sm border border-black px-2 py-0.5 font-mono text-xs font-semibold">
                      {item.match_score}% MATCH
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-semibold">{item.title}</h2>
                  <p className="text-xs text-neutral-500">{item.company}</p>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-sm border border-neutral-200 px-3 py-1.5 text-xs font-medium hover:border-black"
                  >
                    Open Link
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    disabled={preparingUrl === item.url}
                    onClick={() => handlePrepareKit(item)}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-black bg-black px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {preparingUrl === item.url ? "Preparing..." : "Prepare Kit"}
                  </button>
                </div>
              </div>

              {item.snippet && (
                <p className="text-xs leading-relaxed text-neutral-700">
                  {item.snippet}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 pt-2 text-xs text-neutral-600">
                <span>{item.match_reason}</span>
                {item.apply_email && (
                  <span className="font-mono text-black">
                    Apply: {item.apply_email}
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
