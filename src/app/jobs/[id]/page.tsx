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

const CARD_BASE =
  "rounded-[24px] border border-black/[0.06] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.03),0_12px_32px_rgba(0,0,0,0.04)]";

const INPUT_CLASS =
  "w-full rounded-2xl border border-transparent bg-[#F5F5F7] px-4 py-2.5 text-[13px] text-[#1D1D1F] placeholder:text-[#86868B] transition-colors focus:border-[#0071E3] focus:bg-white focus:outline-none";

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
    return (
      <div className="h-72 animate-pulse rounded-[24px] bg-white/70" />
    );
  }

  if (!job) {
    return (
      <div className={`${CARD_BASE} mx-auto max-w-xl p-10 text-center text-[14px] text-[#6E6E73]`}>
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
    <div className="space-y-8">
      <div className="no-print flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-widest text-[#86868B]">
            Application Studio
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#1D1D1F]">
            {job.role}
          </h1>
          <p className="mt-1 text-[15px] text-[#6E6E73]">
            {job.company} · <span className="capitalize">{job.status}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="rounded-full bg-white px-4 py-2 text-[13px] font-semibold tabular-nums text-[#1D1D1F] shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-black/[0.06]">
            {job.match_score}% Match
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] bg-white px-4 py-2 text-[13px] font-medium text-[#1D1D1F] transition-colors hover:bg-black/[0.04]"
          >
            <FileDown className="h-3.5 w-3.5" />
            Download PDF CV
          </button>
          {job.job_url && (
            <a
              href={job.job_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0071E3] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#0077ED]"
            >
              Open Apply Link
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="no-print space-y-6">
          <section className={`${CARD_BASE} p-6`}>
            <h2 className="mb-3 text-[12px] font-semibold uppercase tracking-widest text-[#86868B]">
              CV Requirements Checklist — Missing Skills
            </h2>
            {job.missing_skills?.length ? (
              <div className="flex flex-wrap gap-2">
                {job.missing_skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full bg-[#F5F5F7] px-3 py-1 text-[12px] font-medium text-[#1D1D1F]"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-[13px] text-[#6E6E73]">
                All core requirements matched.
              </p>
            )}
          </section>

          <section className={`${CARD_BASE} p-6`}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-[12px] font-semibold uppercase tracking-widest text-[#86868B]">
                Tailored Proposal / Cover Note
              </h2>
              <button
                type="button"
                onClick={() => copyText("cover", job.cover_note)}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-[#F5F5F7] px-3 py-1 text-[12px] font-medium text-[#1D1D1F] transition-colors hover:bg-black/[0.06]"
              >
                {copiedKey === "cover" ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedKey === "cover" ? "Copied" : "Copy Proposal / Email"}
              </button>
            </div>
            <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-[#1D1D1F]">
              {job.cover_note}
            </p>
          </section>

          <section className={`${CARD_BASE} space-y-5 p-6`}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[12px] font-semibold uppercase tracking-widest text-[#86868B]">
                Outreach Composer
              </h2>
              <button
                type="button"
                onClick={() =>
                  copyText("email", `Subject: ${subject}\n\n${bodyText}`)
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-[#F5F5F7] px-3 py-1 text-[12px] font-medium text-[#1D1D1F] transition-colors hover:bg-black/[0.06]"
              >
                {copiedKey === "email" ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedKey === "email" ? "Copied" : "Copy Proposal / Email"}
              </button>
            </div>

            <form onSubmit={handleSendEmail} className="space-y-3.5">
              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[#6E6E73]">
                  To Email
                </label>
                <input
                  type="email"
                  required
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                  placeholder="recruiter@company.com"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[#6E6E73]">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-medium text-[#6E6E73]">
                  Message Body
                </label>
                <textarea
                  rows={7}
                  required
                  value={bodyText}
                  onChange={(e) => setBodyText(e.target.value)}
                  className={`${INPUT_CLASS} leading-relaxed`}
                />
              </div>

              {sendStatus && (
                <p
                  className={`rounded-2xl px-4 py-2.5 text-[12px] ${
                    sendStatus.type === "err"
                      ? "border border-black/[0.12] bg-[#F5F5F7] text-[#1D1D1F]"
                      : "bg-[#F5F5F7] text-[#1D1D1F]"
                  }`}
                >
                  {sendStatus.text}
                </p>
              )}

              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0071E3] px-5 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-[#0077ED] disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {sending ? "Sending..." : "Send via Resend"}
              </button>
            </form>

            <form
              onSubmit={handleDraftReply}
              className="space-y-2.5 border-t border-black/[0.06] pt-4"
            >
              <label className="block text-[12px] font-medium text-[#6E6E73]">
                Or paste an incoming HR email to draft a reply
              </label>
              <textarea
                rows={3}
                value={incomingEmail}
                onChange={(e) => setIncomingEmail(e.target.value)}
                placeholder="Paste recruiter or HR email here..."
                className={INPUT_CLASS}
              />
              <button
                type="submit"
                disabled={drafting || !incomingEmail.trim()}
                className="rounded-full border border-black/[0.1] bg-white px-4 py-1.5 text-[12px] font-medium text-[#1D1D1F] transition-colors hover:bg-black/[0.04] disabled:opacity-50"
              >
                {drafting ? "Drafting..." : "Draft Reply into Message Body"}
              </button>
            </form>
          </section>
        </div>

        <section
          className={`${CARD_BASE} p-6 print:rounded-none print:border-none print:p-0 print:shadow-none`}
        >
          <div className="no-print mb-4 flex items-center justify-between gap-2">
            <h2 className="text-[12px] font-semibold uppercase tracking-widest text-[#86868B]">
              ATS-Friendly Tailored CV
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => copyText("cv", job.tailored_cv_md)}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-[#F5F5F7] px-3 py-1 text-[12px] font-medium text-[#1D1D1F] transition-colors hover:bg-black/[0.06]"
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
                className="inline-flex items-center gap-1.5 rounded-full bg-[#1D1D1F] px-3 py-1 text-[12px] font-medium text-white transition-colors hover:bg-black"
              >
                <FileDown className="h-3 w-3" />
                Download PDF CV
              </button>
            </div>
          </div>

          <div className="mb-4 hidden border-b border-black pb-3 print:block">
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

          <pre className="whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-[#1D1D1F] print:font-sans print:text-[11pt] print:leading-normal print:text-black">
            {job.tailored_cv_md}
          </pre>
        </section>
      </div>
    </div>
  );
}
