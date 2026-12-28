"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowUpRight, Plus, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { HeroPipeline3D } from "@/components/HeroPipeline3D";

gsap.registerPlugin(ScrollTrigger);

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
  const contentRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    if (loading) return;
    const container = contentRef.current;
    if (!container) return;

    const ctx = gsap.context(() => {
      const lines = container.querySelectorAll("[data-line-reveal]");
      if (lines.length) {
        gsap.from(lines, {
          y: 22,
          opacity: 0,
          duration: 0.55,
          stagger: 0.08,
          ease: "power3.out",
          immediateRender: false,
          clearProps: "all",
          scrollTrigger: {
            trigger: lines[0],
            start: "top 90%",
            once: true,
          },
        });
      }

      container.querySelectorAll("[data-divider-expand]").forEach((el) => {
        gsap.from(el, {
          scaleX: 0,
          transformOrigin: "left center",
          duration: 0.65,
          ease: "power2.out",
          immediateRender: false,
          clearProps: "all",
          scrollTrigger: {
            trigger: el,
            start: "top 92%",
            once: true,
          },
        });
      });

      const statCards = container.querySelectorAll("[data-stat-card]");
      if (statCards.length) {
        gsap.from(statCards, {
          y: 18,
          scale: 0.97,
          opacity: 0,
          duration: 0.5,
          stagger: 0.07,
          ease: "power3.out",
          immediateRender: false,
          clearProps: "all",
          scrollTrigger: {
            trigger: statCards[0],
            start: "top 90%",
            once: true,
          },
        });
      }

      container
        .querySelectorAll<HTMLElement>("[data-count-target]")
        .forEach((el) => {
          const target = Number(el.dataset.countTarget ?? "0");
          const suffix = el.dataset.countSuffix ?? "";
          const counter = { val: 0 };
          gsap.to(counter, {
            val: target,
            duration: 0.9,
            ease: "power2.out",
            scrollTrigger: {
              trigger: el,
              start: "top 90%",
              once: true,
            },
            onUpdate: () => {
              el.textContent = `${Math.round(counter.val)}${suffix}`;
            },
          });
        });

      const jobCards = container.querySelectorAll("[data-job-card]");
      if (jobCards.length) {
        gsap.from(jobCards, {
          y: 20,
          scale: 0.97,
          opacity: 0,
          duration: 0.5,
          stagger: 0.07,
          ease: "power3.out",
          immediateRender: false,
          clearProps: "all",
          scrollTrigger: {
            trigger: jobCards[0],
            start: "top 90%",
            once: true,
          },
        });
      }

      const panels = container.querySelectorAll("[data-panel-reveal]");
      if (panels.length) {
        gsap.from(panels, {
          y: 18,
          scale: 0.98,
          opacity: 0,
          duration: 0.55,
          ease: "power3.out",
          immediateRender: false,
          clearProps: "all",
          scrollTrigger: {
            trigger: panels[0],
            start: "top 90%",
            once: true,
          },
        });
      }

      ScrollTrigger.refresh();
    }, container);

    return () => ctx.revert();
  }, [loading, signedIn, jobs.length]);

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
      <div ref={contentRef} className="space-y-10">
        <HeroPipeline3D signedIn={false} />
        <div
          data-panel-reveal
          className={`${CARD_BASE} mx-auto max-w-2xl p-8 text-center`}
        >
          <p
            data-line-reveal
            className="text-[12px] font-medium uppercase tracking-widest text-[#86868B]"
          >
            Get Started
          </p>
          <div
            data-divider-expand
            className="mx-auto my-3 h-px w-16 bg-black/[0.08]"
          />
          <p
            data-line-reveal
            className="mx-auto max-w-md text-[15px] leading-relaxed text-[#6E6E73]"
          >
            Sign in with Google from the top bar to save your Profile Vault,
            discover live opportunities, and track your applications.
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
    { label: "Tracked", value: totalCount, suffix: "" },
    { label: "Avg Match", value: avgMatch, suffix: "%" },
    { label: "Applied", value: appliedCount, suffix: "" },
    { label: "Interviews", value: interviewCount, suffix: "" },
  ];

  return (
    <div ref={contentRef} className="space-y-10">
      <HeroPipeline3D signedIn={true} />

      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p
            data-line-reveal
            className="text-[12px] font-medium uppercase tracking-widest text-[#86868B]"
          >
            Workspace
          </p>
          <h2
            data-line-reveal
            className="mt-1 text-3xl font-semibold tracking-tight text-[#1D1D1F]"
          >
            Dashboard
          </h2>
          <p data-line-reveal className="mt-1 text-[15px] text-[#6E6E73]">
            Track tailored resumes, match scores, and outreach in one place.
          </p>
        </div>
        <div data-line-reveal className="flex flex-wrap items-center gap-2.5">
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

      <div data-divider-expand className="h-px w-full bg-black/[0.06]" />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} data-stat-card className={`${CARD_BASE} p-6`}>
            <p className="text-[12px] font-medium text-[#86868B]">
              {stat.label}
            </p>
            <p
              data-count-target={stat.value}
              data-count-suffix={stat.suffix}
              className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-[#1D1D1F]"
            >
              {stat.value}
              {stat.suffix}
            </p>
          </div>
        ))}
      </section>

      {jobs.length === 0 ? (
        <div data-panel-reveal className={`${CARD_BASE} p-10 text-center`}>
          <h3 className="text-lg font-semibold tracking-tight text-[#1D1D1F]">
            No saved opportunities yet
          </h3>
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
              data-job-card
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

                <h3 className="mt-4 text-[17px] font-semibold tracking-tight text-[#1D1D1F]">
                  {job.role}
                </h3>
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
