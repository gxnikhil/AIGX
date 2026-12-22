"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Check, Copy, ExternalLink, Printer } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface JobDetail {
  id: string;
  company: string;
  role: string;
  job_url: string;
  match_score: number;
  missing_skills: string[];
  tailored_cv_md: string;
  cover_note: string;
  status: string;
}

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [job, setJob] = useState<JobDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [emailText, setEmailText] = useState("");
  const [draftReply, setDraftReply] = useState("");
  const [drafting, setDrafting] = useState(false);

  useEffect(() => {
    const load = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || !id) {
        setLoading(false);
        return;
      }

      const { data } = await supabase
        .from("jobs")
        .select("*")
        .eq("id", id)
        .eq("user_id", user.id)
        .single();

      setJob((data as JobDetail) ?? null);
      setLoading(false);
    };

    load();
  }, [id]);

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleDraftEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job || !emailText.trim()) return;
    setDrafting(true);
    setDraftReply("");

    const res = await fetch("/api/draft-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email_text: emailText,
        company: job.company,
        role: job.role,
      }),
    });

    const text = await res.text();
    setDraftReply(res.ok ? text : "Failed to generate reply.");
    setDrafting(false);
  };

  if (loading) {
    return <p className="text-sm text-neutral-500">Loading...</p>;
  }

  if (!job) {
    return (
      <div className="rounded-sm border border-neutral-200 p-8 text-sm text-neutral-600">
        Job not found or unauthorized.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{job.role}</h1>
          <p className="text-sm text-neutral-600">{job.company}</p>
        </div>

        <div className="flex items-center gap-3">
          <span className="rounded-sm border border-black px-3 py-1 font-mono text-xs font-semibold">
            {job.match_score}% MATCH
          </span>
          {job.job_url && (
            <a
              href={job.job_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-sm border border-black bg-black px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800"
            >
              Apply
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="no-print space-y-6">
          <section className="rounded-sm border border-neutral-200 p-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Missing Skills
            </h2>
            {job.missing_skills?.length ? (
              <div className="flex flex-wrap gap-2">
                {job.missing_skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-sm border border-neutral-200 px-2 py-1 text-xs text-neutral-800"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-neutral-500">None identified.</p>
            )}
          </section>

          <section className="rounded-sm border border-neutral-200 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Cover Note
              </h2>
              <button
                type="button"
                onClick={() => copyText("cover", job.cover_note)}
                className="inline-flex items-center gap-1 rounded-sm border border-neutral-200 px-2 py-1 text-xs hover:bg-neutral-100"
              >
                {copiedKey === "cover" ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedKey === "cover" ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-800">
              {job.cover_note}
            </p>
          </section>

          <section className="rounded-sm border border-neutral-200 p-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">
              HR Email Reply Draft
            </h2>
            <form onSubmit={handleDraftEmail} className="space-y-3">
              <textarea
                rows={4}
                value={emailText}
                onChange={(e) => setEmailText(e.target.value)}
                placeholder="Paste recruiter or HR email here..."
                className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-xs focus:border-black focus:outline-none"
              />
              <button
                type="submit"
                disabled={drafting}
                className="rounded-sm border border-black bg-black px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
              >
                {drafting ? "Drafting..." : "Draft Reply"}
              </button>
            </form>

            {draftReply && (
              <div className="mt-4 border-t border-neutral-200 pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-500">
                    Suggested Reply
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("reply", draftReply)}
                    className="inline-flex items-center gap-1 rounded-sm border border-neutral-200 px-2 py-1 text-xs hover:bg-neutral-100"
                  >
                    {copiedKey === "reply" ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    {copiedKey === "reply" ? "Copied" : "Copy"}
                  </button>
                </div>
                <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-neutral-800">
                  {draftReply}
                </pre>
              </div>
            )}
          </section>
        </div>

        <section className="rounded-sm border border-neutral-200 p-4 print:border-none print:p-0">
          <div className="no-print mb-3 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Tailored CV (Markdown)
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => copyText("cv", job.tailored_cv_md)}
                className="inline-flex items-center gap-1 rounded-sm border border-neutral-200 px-2 py-1 text-xs hover:bg-neutral-100"
              >
                {copiedKey === "cv" ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedKey === "cv" ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 rounded-sm border border-neutral-200 px-2 py-1 text-xs hover:bg-neutral-100"
              >
                <Printer className="h-3 w-3" />
                Print / PDF
              </button>
            </div>
          </div>
          <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-neutral-900">
            {job.tailored_cv_md}
          </pre>
        </section>
      </div>
    </div>
  );
}
