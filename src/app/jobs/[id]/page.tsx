"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Check, Copy, ExternalLink, FileDown, Send } from "lucide-react";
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

interface UserProfile {
  full_name: string | null;
  contact_email: string | null;
  phone: string | null;
  location: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  portfolio_url: string | null;
}

export default function JobDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [job, setJob] = useState<JobDetail | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [toEmail, setToEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendStatus, setSendStatus] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [incomingEmail, setIncomingEmail] = useState("");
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

      const [{ data: jobData }, { data: profileData }] = await Promise.all([
        supabase
          .from("jobs")
          .select("*")
          .eq("id", id)
          .eq("user_id", user.id)
          .single(),
        supabase
          .from("profiles")
          .select(
            "full_name, contact_email, phone, location, github_url, linkedin_url, portfolio_url"
          )
          .eq("id", user.id)
          .maybeSingle(),
      ]);

      const loadedJob = (jobData as JobDetail) ?? null;
      setJob(loadedJob);
      setProfile((profileData as UserProfile) ?? null);

      if (loadedJob) {
        setSubject(`Application: ${loadedJob.role} at ${loadedJob.company}`);
        setBodyText(loadedJob.cover_note ?? "");
      }

      setLoading(false);
    };

    load();
  }, [id]);

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleDraftReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job || !incomingEmail.trim()) return;
    setDrafting(true);
    setSendStatus(null);

    try {
      const res = await fetch("/api/draft-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email_text: incomingEmail,
          company: job.company,
          role: job.role,
        }),
      });

      const text = await res.text();
      if (res.ok) {
        setBodyText(text);
      } else {
        setSendStatus({ type: "err", text: "Failed to generate reply draft." });
      }
    } catch {
      setSendStatus({ type: "err", text: "Network error drafting reply." });
    } finally {
      setDrafting(false);
    }
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!job) return;
    setSending(true);
    setSendStatus(null);

    try {
      const res = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: job.id,
          toEmail,
          subject,
          bodyText,
        }),
      });

      const raw = await res.text();
      let data: { success?: boolean; id?: string; error?: string } | null = null;
      try {
        data = JSON.parse(raw);
      } catch {
        data = null;
      }

      if (!res.ok) {
        setSendStatus({
          type: "err",
          text: data?.error ?? (raw || `Send failed (${res.status}).`),
        });
        setSending(false);
        return;
      }

      setJob((prev) => (prev ? { ...prev, status: "applied" } : prev));
      setSendStatus({
        type: "ok",
        text: data?.id
          ? `Email sent via Resend (ID: ${data.id}). Status updated to applied.`
          : "Email sent via Resend. Status updated to applied.",
      });
    } catch (err) {
      setSendStatus({
        type: "err",
        text: err instanceof Error ? err.message : "Network error sending email.",
      });
    } finally {
      setSending(false);
    }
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

  const contactItems = [
    profile?.contact_email,
    profile?.phone,
    profile?.location,
    profile?.github_url,
    profile?.linkedin_url,
    profile?.portfolio_url,
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{job.role}</h1>
          <p className="text-sm text-neutral-600">
            {job.company} · <span className="capitalize">{job.status}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-sm border border-black px-3 py-1.5 font-mono text-xs font-semibold">
            {job.match_score}% MATCH
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-sm border border-black bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-neutral-100"
          >
            <FileDown className="h-3.5 w-3.5" />
            Download PDF CV
          </button>
          {job.job_url && (
            <a
              href={job.job_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-sm border border-black bg-black px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800"
            >
              Open Apply Link
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="no-print space-y-6">
          <section className="rounded-sm border border-neutral-200 p-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">
              CV Requirements Checklist — Missing Skills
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
              <p className="text-xs text-neutral-500">
                All core requirements matched.
              </p>
            )}
          </section>

          <section className="rounded-sm border border-neutral-200 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Tailored Proposal / Cover Note
              </h2>
              <button
                type="button"
                onClick={() => copyText("cover", job.cover_note)}
                className="inline-flex items-center gap-1 rounded-sm border border-neutral-200 px-2 py-1 text-xs hover:border-black"
              >
                {copiedKey === "cover" ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedKey === "cover" ? "Copied" : "Copy Proposal / Email"}
              </button>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-800">
              {job.cover_note}
            </p>
          </section>

          <section className="space-y-4 rounded-sm border border-neutral-200 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
                Email / Cold Outreach Draft
              </h2>
              <button
                type="button"
                onClick={() =>
                  copyText("email", `Subject: ${subject}\n\n${bodyText}`)
                }
                className="inline-flex items-center gap-1 rounded-sm border border-neutral-200 px-2 py-1 text-xs hover:border-black"
              >
                {copiedKey === "email" ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedKey === "email" ? "Copied" : "Copy Proposal / Email"}
              </button>
            </div>

            <form onSubmit={handleSendEmail} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-600">
                  To Email
                </label>
                <input
                  type="email"
                  required
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                  placeholder="recruiter@company.com"
                  className="w-full rounded-sm border border-neutral-200 px-3 py-1.5 text-xs focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-600">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full rounded-sm border border-neutral-200 px-3 py-1.5 text-xs focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-600">
                  Message Body
                </label>
                <textarea
                  rows={7}
                  required
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-xs leading-relaxed focus:border-black focus:outline-none"
                />
              </div>

              {sendStatus && (
                <p
                  className={`rounded-sm border px-3 py-2 text-xs ${
                    sendStatus.type === "err"
                      ? "border-black text-black"
                      : "border-neutral-200 bg-neutral-50 text-neutral-800"
                  }`}
                >
                  {sendStatus.text}
                </p>
              )}

              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-1.5 rounded-sm border border-black bg-black px-3 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {sending ? "Sending..." : "Send via Resend"}
              </button>
            </form>

            <form
              onSubmit={handleDraftReply}
              className="space-y-2 border-t border-neutral-200 pt-3"
            >
              <label className="block text-xs font-medium text-neutral-500">
                Or paste incoming HR email to draft a reply
              </label>
              <textarea
                rows={3}
                value={incomingEmail}
                onChange={(e) => setIncomingEmail(e.target.value)}
                placeholder="Paste recruiter or HR email here..."
                className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-xs focus:border-black focus:outline-none"
              />
              <button
                type="submit"
                disabled={drafting || !incomingEmail.trim()}
                className="rounded-sm border border-neutral-200 px-3 py-1 text-xs font-medium hover:border-black disabled:opacity-50"
              >
                {drafting ? "Drafting..." : "Draft Reply into Message Body"}
              </button>
            </form>
          </section>
        </div>

        <section className="rounded-sm border border-neutral-200 p-4 print:border-none print:p-0">
          <div className="no-print mb-3 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
              ATS-Friendly Tailored CV
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => copyText("cv", job.tailored_cv_md)}
                className="inline-flex items-center gap-1 rounded-sm border border-neutral-200 px-2 py-1 text-xs hover:border-black"
              >
                {copiedKey === "cv" ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedKey === "cv" ? "Copied" : "Copy CV"}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 rounded-sm border border-black bg-black px-2 py-1 text-xs text-white hover:bg-neutral-800"
              >
                <FileDown className="h-3 w-3" />
                Download PDF CV
              </button>
            </div>
          </div>

          <div className="hidden border-b border-black pb-3 mb-4 print:block">
            {profile?.full_name && (
              <h1 className="text-xl font-bold tracking-tight text-black">
                {profile.full_name}
              </h1>
            )}
            {contactItems.length > 0 && (
              <p className="mt-1 text-xs text-neutral-700">
                {contactItems.join(" | ")}
              </p>
            )}
          </div>

          <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-neutral-900 print:font-sans print:text-[11pt] print:leading-normal">
            {job.tailored_cv_md}
          </pre>
        </section>
      </div>
    </div>
  );
}
