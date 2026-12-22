"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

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
    return <p className="text-sm text-neutral-500">Loading...</p>;
  }

  if (!signedIn) {
    return (
      <div className="rounded-sm border border-neutral-200 p-8">
        <h1 className="text-lg font-semibold">AIGX Job Copilot</h1>
        <p className="mt-2 text-sm text-neutral-600">
          Sign in with Google from the top bar to manage your Master Profile and
          tailored job applications.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-neutral-500">
            {jobs.length} tracked {jobs.length === 1 ? "job" : "jobs"}
          </p>
        </div>
        <Link
          href="/jobs/new"
          className="inline-flex items-center gap-1.5 rounded-sm border border-black bg-black px-3 py-2 text-xs font-medium text-white hover:bg-neutral-800"
        >
          <Plus className="h-3.5 w-3.5" />
          New Job
        </Link>
      </div>

      {jobs.length === 0 ? (
        <div className="rounded-sm border border-neutral-200 p-8 text-sm text-neutral-600">
          No jobs analyzed yet. Ensure your{" "}
          <Link href="/profile" className="underline">
            Profile
          </Link>{" "}
          is saved, then add a{" "}
          <Link href="/jobs/new" className="underline">
            New Job
          </Link>
          .
        </div>
      ) : (
        <div className="overflow-x-auto rounded-sm border border-neutral-200">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200 bg-neutral-50 text-xs font-medium uppercase tracking-wider text-neutral-500">
                <th className="px-4 py-3">Match</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">View</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {jobs.map((job) => (
                <tr key={job.id} className="hover:bg-neutral-50">
                  <td className="px-4 py-3 font-mono text-xs font-semibold">
                    {job.match_score}%
                  </td>
                  <td className="px-4 py-3 font-medium">{job.company}</td>
                  <td className="px-4 py-3 text-neutral-700">{job.role}</td>
                  <td className="px-4 py-3">
                    <select
                      value={job.status}
                      onChange={(e) =>
                        updateStatus(job.id, e.target.value as JobStatus)
                      }
                      aria-label={`Status for ${job.company}`}
                      className="rounded-sm border border-neutral-200 bg-white px-2 py-1 text-xs capitalize focus:border-black focus:outline-none"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/jobs/${job.id}`}
                      className="inline-flex items-center gap-1 text-xs font-medium text-black hover:underline"
                    >
                      Open
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
