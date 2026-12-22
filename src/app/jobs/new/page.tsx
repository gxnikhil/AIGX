"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewJobPage() {
  const router = useRouter();
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [jdText, setJdText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/analyze-job", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company,
          role,
          job_url: jobUrl,
          jd_text: jdText,
        }),
      });

      const raw = await res.text();
      let data: { id?: string; error?: string } | null = null;
      try {
        data = JSON.parse(raw);
      } catch {
        data = null;
      }

      if (!res.ok) {
        setError(data?.error ?? (raw || `Request failed (${res.status}).`));
        setSubmitting(false);
        return;
      }

      if (!data?.id) {
        setError("Server returned an unexpected response.");
        setSubmitting(false);
        return;
      }

      router.push(`/jobs/${data.id}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Network error while analyzing job."
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">New Job</h1>
        <p className="text-sm text-neutral-500">
          Analyze a job description against your Master Profile.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
              Company
            </label>
            <input
              type="text"
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
              Role
            </label>
            <input
              type="text"
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
            Job URL
          </label>
          <input
            type="url"
            value={jobUrl}
            onChange={(e) => setJobUrl(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
            Job Description
          </label>
          <textarea
            rows={12}
            required
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            placeholder="Paste full job description..."
            className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
          />
        </div>

        {error && (
          <p className="rounded-sm border border-black px-3 py-2 text-xs">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="rounded-sm border border-black bg-black px-4 py-2 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
        >
          {submitting ? "Analyzing..." : "Analyze & Tailor"}
        </button>
      </form>
    </div>
  );
}
