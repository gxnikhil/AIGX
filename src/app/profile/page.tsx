"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

function toCsv(arr?: string[] | null) {
  return Array.isArray(arr) ? arr.join(", ") : "";
}

function fromCsv(val: string) {
  return val
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function ProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [skills, setSkills] = useState("");
  const [preferredRoles, setPreferredRoles] = useState("");
  const [preferredLocations, setPreferredLocations] = useState("");
  const [resumeText, setResumeText] = useState("");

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
        .from("master_profile")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (data) {
        setFullName(data.full_name ?? "");
        setSkills(toCsv(data.skills));
        setPreferredRoles(toCsv(data.preferred_roles));
        setPreferredLocations(toCsv(data.preferred_locations));
        const raw = data.master_resume_json;
        if (raw && typeof raw === "object" && "raw_text" in raw) {
          setResumeText(String(raw.raw_text ?? ""));
        } else if (raw) {
          setResumeText(JSON.stringify(raw, null, 2));
        }
      }

      setLoading(false);
    };

    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setMessage("Unauthorized. Please sign in.");
      setSaving(false);
      return;
    }

    let master_resume_json: unknown = { raw_text: resumeText };
    const trimmed = resumeText.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        master_resume_json = JSON.parse(trimmed);
      } catch {
        master_resume_json = { raw_text: resumeText };
      }
    }

    const { error } = await supabase.from("master_profile").upsert(
      {
        user_id: user.id,
        full_name: fullName.trim(),
        skills: fromCsv(skills),
        preferred_roles: fromCsv(preferredRoles),
        preferred_locations: fromCsv(preferredLocations),
        master_resume_json,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );

    setSaving(false);
    setMessage(error ? `Error: ${error.message}` : "Profile saved.");
  };

  if (loading) {
    return <p className="text-sm text-neutral-500">Loading...</p>;
  }

  if (!signedIn) {
    return (
      <div className="rounded-sm border border-neutral-200 p-8 text-sm text-neutral-600">
        Sign in to edit your Master Profile.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Master Profile</h1>
        <p className="text-sm text-neutral-500">
          Source of truth for all AI resume tailoring and match scoring.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
            Full Name
          </label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
            Skills (comma-separated)
          </label>
          <input
            type="text"
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            placeholder="TypeScript, Next.js, PostgreSQL, Python"
            className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
              Preferred Roles
            </label>
            <input
              type="text"
              value={preferredRoles}
              onChange={(e) => setPreferredRoles(e.target.value)}
              placeholder="Software Engineer, Full Stack"
              className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
              Preferred Locations
            </label>
            <input
              type="text"
              value={preferredLocations}
              onChange={(e) => setPreferredLocations(e.target.value)}
              placeholder="Remote, New York"
              className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
            Master Resume (JSON or plain text)
          </label>
          <textarea
            rows={12}
            required
            value={resumeText}
            onChange={(e) => setResumeText(e.target.value)}
            placeholder="Paste your full resume JSON or plain text experience, projects, education..."
            className="w-full rounded-sm border border-neutral-200 px-3 py-2 font-mono text-xs focus:border-black focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={saving}
            className="rounded-sm border border-black bg-black px-4 py-2 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Profile"}
          </button>
          {message && <span className="text-xs text-neutral-600">{message}</span>}
        </div>
      </form>
    </div>
  );
}
