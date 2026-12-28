"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Search, Sparkles } from "lucide-react";
import {
  ParticleAgent,
  type ParticleAgentState,
} from "@/components/ui/particle-agent";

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

const CARD_BASE =
  "rounded-[24px] border border-black/[0.06] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.03),0_12px_32px_rgba(0,0,0,0.04)]";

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

  const agentState: ParticleAgentState = searching
    ? "research"
    : preparingUrl
      ? "review"
      : error
        ? "error"
        : prompt.trim()
          ? "listening"
          : "idle";

  return (
    <div className="space-y-8">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-[12px] font-medium uppercase tracking-widest text-[#86868B]">
          Discovery
        </p>
        <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-[#1D1D1F] sm:text-4xl">
          Find your next role.
        </h1>
        <p className="mt-2 text-[15px] text-[#6E6E73]">
          Describe what you want in English or Hinglish. AIGX searches live jobs,
          internships, and freelance gigs ranked against your Profile Vault.
        </p>
      </div>

      <div className={`${CARD_BASE} mx-auto max-w-3xl overflow-hidden`}>
        <div className="relative h-[180px] w-full bg-black">
          <ParticleAgent state={agentState} className="absolute inset-0" />
          <span className="pointer-events-none absolute right-4 top-3 rounded-full border border-white/15 bg-black/50 px-2.5 py-0.5 text-[11px] font-medium capitalize text-white/75 backdrop-blur-md">
            {agentState}
          </span>
        </div>
        <div className="p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., prompt engineering aur next.js ke liye remote jobs, internships aur freelance gigs dhoondh"
              className="flex-1 rounded-2xl border border-transparent bg-[#F5F5F7] px-4 py-3 text-[14px] text-[#1D1D1F] placeholder:text-[#86868B] transition-colors focus:border-[#0071E3] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={searching || !prompt.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0071E3] px-5 py-3 text-[13px] font-medium text-white transition-colors hover:bg-[#0077ED] disabled:opacity-50"
            >
              <Search className="h-3.5 w-3.5" />
              {searching ? "Discovering..." : "Discover Opportunities"}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-[#86868B]">Try:</span>
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setPrompt(ex);
                  runSearch(ex);
                }}
                className="rounded-full bg-[#F5F5F7] px-3 py-1 text-[12px] font-medium text-[#6E6E73] transition-colors hover:bg-black/[0.06] hover:text-[#1D1D1F]"
              >
                {ex}
              </button>
            ))}
          </div>
          </form>
        </div>
      </div>

      {error && (
        <p className="mx-auto max-w-3xl rounded-2xl border border-black/[0.12] bg-white px-4 py-3 text-[13px] text-[#1D1D1F]">
          {error}
        </p>
      )}

      {intent && (
        <div className={`${CARD_BASE} mx-auto max-w-4xl space-y-4 p-6`}>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-[#86868B]">
                Search Intent
              </p>
              <p className="mt-1 text-[14px] text-[#1D1D1F]">
                {intent.role_summary}
              </p>
            </div>

            <div className="inline-flex rounded-full bg-[#F5F5F7] p-1">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  className={`rounded-full px-3.5 py-1 text-[12px] font-medium transition-colors ${
                    filter === f.key
                      ? "bg-[#0071E3] text-white"
                      : "text-[#6E6E73] hover:text-[#1D1D1F]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {intent.search_queries.length > 0 && (
            <div className="flex flex-wrap gap-1.5 border-t border-black/[0.06] pt-3">
              {intent.search_queries.map((q) => (
                <span
                  key={q}
                  className="rounded-full bg-[#F5F5F7] px-3 py-1 text-[11px] font-medium text-[#6E6E73]"
                >
                  {q}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {intent && filteredResults.length === 0 && !searching && (
        <div className={`${CARD_BASE} mx-auto max-w-4xl p-10 text-center text-[14px] text-[#6E6E73]`}>
          No matching opportunities found for this filter. Try another filter or
          broaden your prompt.
        </div>
      )}

      {filteredResults.length > 0 && (
        <div className="mx-auto grid max-w-4xl gap-4">
          {filteredResults.map((item) => (
            <article
              key={item.url}
              className={`${CARD_BASE} space-y-4 p-6 transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(0,0,0,0.08)]`}
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[#F5F5F7] px-3 py-0.5 text-[11px] font-medium uppercase tracking-wider text-[#6E6E73]">
                      {item.opportunity_type}
                    </span>
                    <span className="rounded-full bg-[#1D1D1F] px-3 py-0.5 text-[11px] font-semibold tabular-nums text-white">
                      {item.match_score}% Match
                    </span>
                  </div>
                  <h2 className="mt-2.5 text-[18px] font-semibold tracking-tight text-[#1D1D1F]">
                    {item.title}
                  </h2>
                  <p className="text-[13px] text-[#6E6E73]">{item.company}</p>
                </div>

                <div className="flex items-center gap-2">
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] bg-white px-3.5 py-2 text-[12px] font-medium text-[#1D1D1F] transition-colors hover:bg-black/[0.04]"
                  >
                    Open Link
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    disabled={preparingUrl === item.url}
                    onClick={() => handlePrepareKit(item)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0071E3] px-4 py-2 text-[12px] font-medium text-white transition-colors hover:bg-[#0077ED] disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {preparingUrl === item.url ? "Preparing..." : "Prepare Kit"}
                  </button>
                </div>
              </div>

              {item.snippet && (
                <p className="text-[13px] leading-relaxed text-[#6E6E73]">
                  {item.snippet}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-3 text-[12px] text-[#6E6E73]">
                <span>{item.match_reason}</span>
                {item.apply_email && (
                  <span className="font-medium text-[#1D1D1F]">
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
