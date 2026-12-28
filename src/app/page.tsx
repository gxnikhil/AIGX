"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { ParticleAgent } from "@/components/ui/particle-agent";

type JobStatus = "saved" | "applied" | "interview" | "rejected";

interface JobRow {
  id: string;
  company: string;
  role: string;
  match_score: number;
  status: JobStatus;
  created_at: string;
}

const STATUSES: JobStatus[] = ["saved", "applied", "interview", "rejected"];

const CARD_BASE =
  "rounded-[24px] border border-black/[0.06] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.03),0_12px_32px_rgba(0,0,0,0.04)]";

export default function DashboardPage() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    const load = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setSignedIn(false);
        setLoading(false);
        return;
      }

      setSignedIn(true);
      const { data } = await supabase
        .from("jobs")
        .select("id, company, role, match_score, status, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      setJobs((data as JobRow[]) ?? []);
      setLoading(false);
    };

    load();
  }, []);

  const updateStatus = async (id: string, status: JobStatus) => {
    setJobs((prev) =>
      prev.map((job) => (job.id === id ? { ...job, status } : job))
    );
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    await supabase
      .from("jobs")
      .update({ status })
      .eq("id", id)
      .eq("user_id", user.id);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-64 animate-pulse rounded-2xl bg-black/[0.05]" />
        <div className="grid gap-4 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-[24px] bg-white/70"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!signedIn) {
    return (
      <div className={`${CARD_BASE} mx-auto max-w-2xl overflow-hidden`}>
        <ParticleAgent
          state="idle"
          className="relative h-[280px] w-full sm:h-[320px]"
        />
        <div className="p-8 text-center sm:p-10">
          <p className="text-[12px] font-medium uppercase tracking-widest text-[#86868B]">
            AIGX Job Copilot
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1D1D1F]">
            Your career pipeline, distilled.
          </h1>
          <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-[#6E6E73]">
            Sign in with Google from the top bar to build your Profile Vault,
            discover tailored opportunities, and craft ATS-ready applications.
          </p>
        </div>
      </div>
    );
  }

  const totalCount = jobs.length;
  const avgMatch = totalCount
    ? Math.round(jobs.reduce((acc, j) => acc + j.match_score, 0) / totalCount)
    : 0;
  const appliedCount = jobs.filter((j) => j.status === "applied").length;
  const interviewCount = jobs.filter((j) => j.status === "interview").length;

  const stats = [
    { label: "Tracked", value: totalCount },
    { label: "Avg Match", value: `${avgMatch}%` },
    { label: "Applied", value: appliedCount },
    { label: "Interviews", value: interviewCount },
  ];

  return (
    <div className="space-y-10">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-[12px] font-medium uppercase tracking-widest text-[#86868B]">
            Workspace
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#1D1D1F]">
            Dashboard
          </h1>
          <p className="mt-1 text-[15px] text-[#6E6E73]">
            Track tailored resumes, match scores, and outreach in one place.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/jobs/new"
            className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.1] bg-white px-4 py-2 text-[13px] font-medium text-[#1D1D1F] transition-colors hover:bg-black/[0.04]"
          >
            <Plus className="h-3.5 w-3.5" />
            New Job
          </Link>
          <Link
            href="/discover"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0071E3] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#0077ED]"
          >
            <Search className="h-3.5 w-3.5" />
            Discover
          </Link>
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className={`${CARD_BASE} p-6`}>
            <p className="text-[12px] font-medium text-[#86868B]">
              {stat.label}
            </p>
            <p className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-[#1D1D1F]">
              {stat.value}
            </p>
          </div>
        ))}
      </section>

      {jobs.length === 0 ? (
        <div className={`${CARD_BASE} p-10 text-center`}>
          <h2 className="text-lg font-semibold tracking-tight text-[#1D1D1F]">
            No saved opportunities yet
          </h2>
          <p className="mx-auto mt-2 max-w-md text-[14px] text-[#6E6E73]">
            Complete your{" "}
            <Link href="/profile" className="text-[#0071E3] hover:underline">
              Profile Vault
            </Link>
            , then search live roles on{" "}
            <Link href="/discover" className="text-[#0071E3] hover:underline">
              Discover
            </Link>{" "}
            or paste a job description in{" "}
            <Link href="/jobs/new" className="text-[#0071E3] hover:underline">
              New Job
            </Link>
            .
          </p>
        </div>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {jobs.map((job) => (
            <article
              key={job.id}
              className={`${CARD_BASE} flex flex-col justify-between p-6 transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-[0_18px_40px_rgba(0,0,0,0.08)]`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#F5F5F7] px-3 py-1 text-[12px] font-semibold tabular-nums text-[#1D1D1F]">
                    {job.match_score}% Match
                  </span>
                  <select
                    value={job.status}
                    onChange={(e) =>
                      updateStatus(job.id, e.target.value as JobStatus)
                    }
                    aria-label={`Status for ${job.company}`}
                    className="rounded-full border border-black/[0.08] bg-[#F5F5F7] px-3 py-1 text-[12px] font-medium capitalize text-[#1D1D1F] focus:border-[#0071E3] focus:outline-none"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <h2 className="mt-4 text-[17px] font-semibold tracking-tight text-[#1D1D1F]">
                  {job.role}
                </h2>
                <p className="mt-1 text-[14px] text-[#6E6E73]">{job.company}</p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-black/[0.06] pt-4">
                <span className="text-[12px] text-[#86868B]">
                  {new Date(job.created_at).toLocaleDateString()}
                </span>
                <Link
                  href={`/jobs/${job.id}`}
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0071E3] hover:underline"
                >
                  Open Studio
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
