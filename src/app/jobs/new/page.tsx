"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const INPUT_CLASS =
  "w-full rounded-2xl border border-transparent bg-[#F5F5F7] px-4 py-2.5 text-[14px] text-[#1D1D1F] placeholder:text-[#86868B] transition-colors focus:border-[#0071E3] focus:bg-white focus:outline-none";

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
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <p className="text-[12px] font-medium uppercase tracking-widest text-[#86868B]">
          Application Studio
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#1D1D1F]">
          New Job
        </h1>
        <p className="mt-1 text-[15px] text-[#6E6E73]">
          Paste a job description to tailor your CV and outreach against your
          Profile Vault.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-[24px] border border-black/[0.06] bg-white p-6 shadow-[0_2px_10px_rgba(0,0,0,0.03),0_12px_32px_rgba(0,0,0,0.04)] sm:p-8"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[#6E6E73]">
              Company
            </label>
            <input
              type="text"
              required
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] font-medium text-[#6E6E73]">
              Role
            </label>
            <input
              type="text"
              required
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-[12px] font-medium text-[#6E6E73]">
            Job URL
          </label>
          <input
            type="url"
            value={jobUrl}
            onChange={(e) => setJobUrl(e.target.value)}
            placeholder="https://..."
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-[12px] font-medium text-[#6E6E73]">
            Job Description
          </label>
          <textarea
            rows={12}
            required
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            placeholder="Paste full job description..."
            className={INPUT_CLASS}
          />
        </div>

        {error && (
          <p className="rounded-2xl border border-black/[0.12] bg-[#F5F5F7] px-4 py-3 text-[13px] text-[#1D1D1F]">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="rounded-full bg-[#0071E3] px-5 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-[#0077ED] disabled:opacity-50"
        >
          {submitting ? "Analyzing..." : "Analyze & Tailor"}
        </button>
      </form>
    </div>
  );
}
