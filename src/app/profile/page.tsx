"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface ProjectSummary {
  name: string;
  description?: string;
  url?: string;
  language?: string;
  stars?: number;
}

interface SavedProfile {
  id: string;
  full_name: string | null;
  phone: string | null;
  contact_email: string | null;
  location: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  instagram_url: string | null;
  portfolio_url: string | null;
  preferred_roles: string | null;
  skills: string[] | null;
  raw_profile_summary: string | null;
  master_resume_json: {
    summary?: string;
    projects?: ProjectSummary[];
    github_stats?: {
      username?: string;
      public_repos?: number;
      followers?: number;
    } | null;
  } | null;
  updated_at: string | null;
}

export default function ProfilePage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [preferredRoles, setPreferredRoles] = useState("");
  const [rawSummary, setRawSummary] = useState("");

  const [savedProfile, setSavedProfile] = useState<SavedProfile | null>(null);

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
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      const profile = data as SavedProfile | null;
      if (profile) {
        setFullName(profile.full_name ?? "");
        setContactEmail(profile.contact_email || user.email || "");
        setPhone(profile.phone ?? "");
        setLocation(profile.location ?? "");
        setGithubUrl(profile.github_url ?? "");
        setLinkedinUrl(profile.linkedin_url ?? "");
        setInstagramUrl(profile.instagram_url ?? "");
        setPortfolioUrl(profile.portfolio_url ?? "");
        setPreferredRoles(profile.preferred_roles ?? "");
        setRawSummary(profile.raw_profile_summary ?? "");
        setSavedProfile(profile);
      } else {
        setContactEmail(user.email ?? "");
      }

      setLoading(false);
    };

    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch("/api/enrich-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          contact_email: contactEmail,
          phone,
          location,
          github_url: githubUrl,
          linkedin_url: linkedinUrl,
          instagram_url: instagramUrl,
          portfolio_url: portfolioUrl,
          preferred_roles: preferredRoles,
          raw_profile_summary: rawSummary,
        }),
      });

      const raw = await res.text();
      let data: (SavedProfile & { error?: string }) | null = null;
      try {
        data = JSON.parse(raw);
      } catch {
        data = null;
      }

      if (!res.ok) {
        setError(data?.error ?? (raw || `Failed (${res.status}).`));
        setSaving(false);
        return;
      }

      if (data) {
        setSavedProfile(data);
        setMessage("Master Profile enriched and saved.");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network error saving profile."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-neutral-500">Loading...</p>;
  }

  if (!signedIn) {
    return (
      <div className="rounded-sm border border-neutral-200 p-8 text-sm text-neutral-600">
        Sign in with Google to build and save your Profile Vault.
      </div>
    );
  }

  const projects = savedProfile?.master_resume_json?.projects ?? [];
  const skills = savedProfile?.skills ?? [];
  const contactLinks = [
    { label: "GitHub", url: savedProfile?.github_url },
    { label: "LinkedIn", url: savedProfile?.linkedin_url },
    { label: "Instagram", url: savedProfile?.instagram_url },
    { label: "Portfolio", url: savedProfile?.portfolio_url },
  ].filter((l) => Boolean(l.url));

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Profile Vault</h1>
        <p className="text-sm text-neutral-500">
          Connect your GitHub, links, and experience to auto-build your
          structured Master Profile.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-sm border border-neutral-200 p-5"
      >
        <div className="grid gap-4 sm:grid-cols-2">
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
              Contact Email
            </label>
            <input
              type="email"
              required
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
              Phone Number
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+1 555 000 0000"
              className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
              Location
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City, Country / Remote"
              className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
              GitHub URL
            </label>
            <input
              type="text"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/username"
              className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
              LinkedIn URL
            </label>
            <input
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder="https://linkedin.com/in/username"
              className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
              Instagram URL
            </label>
            <input
              type="url"
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              placeholder="https://instagram.com/username"
              className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
              Portfolio URL
            </label>
            <input
              type="url"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              placeholder="https://yoursite.com"
              className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
            Preferred Roles
          </label>
          <input
            type="text"
            value={preferredRoles}
            onChange={(e) => setPreferredRoles(e.target.value)}
            placeholder="Full Stack Engineer, Backend Developer"
            className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium uppercase tracking-wider text-neutral-600">
            Extra Bio / Education / Internship / Experience
          </label>
          <textarea
            rows={7}
            value={rawSummary}
            onChange={(e) => setRawSummary(e.target.value)}
            placeholder="Paste your education, internships, work experience, achievements, and skills..."
            className="w-full rounded-sm border border-neutral-200 px-3 py-2 text-sm focus:border-black focus:outline-none"
          />
        </div>

        {error && (
          <p className="rounded-sm border border-black px-3 py-2 text-xs">
            {error}
          </p>
        )}

        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-sm border border-black bg-black px-4 py-2 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {saving ? "Building & Saving..." : "Auto-Build & Save Profile"}
          </button>
          {message && (
            <span className="text-xs text-neutral-600">{message}</span>
          )}
        </div>
      </form>

      {savedProfile && (
        <section className="space-y-5 rounded-sm border border-neutral-200 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-neutral-200 pb-3">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider">
                Saved Master Profile
              </h2>
              <p className="text-xs text-neutral-500">
                {savedProfile.full_name || "Unnamed"}
                {savedProfile.location ? ` · ${savedProfile.location}` : ""}
              </p>
            </div>
            {savedProfile.updated_at && (
              <span className="text-xs text-neutral-400">
                Updated{" "}
                {new Date(savedProfile.updated_at).toLocaleDateString()}
              </span>
            )}
          </div>

          {savedProfile.master_resume_json?.summary && (
            <p className="text-sm leading-relaxed text-neutral-800">
              {savedProfile.master_resume_json.summary}
            </p>
          )}

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Contact & Links
            </h3>
            <div className="flex flex-wrap gap-3 text-xs text-neutral-700">
              {savedProfile.contact_email && (
                <span>{savedProfile.contact_email}</span>
              )}
              {savedProfile.phone && <span>{savedProfile.phone}</span>}
              {contactLinks.map((item) => (
                <a
                  key={item.label}
                  href={item.url!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline hover:text-black"
                >
                  {item.label}
                  <ExternalLink className="h-3 w-3" />
                </a>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Detected Skills ({skills.length})
            </h3>
            {skills.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-sm border border-neutral-200 px-2 py-0.5 text-xs text-neutral-800"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-neutral-500">No skills detected yet.</p>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-neutral-500">
              Extracted GitHub Projects ({projects.length})
            </h3>
            {projects.length > 0 ? (
              <div className="divide-y divide-neutral-200 rounded-sm border border-neutral-200">
                {projects.map((proj) => (
                  <div key={proj.name} className="p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{proj.name}</span>
                      <div className="flex items-center gap-2 text-xs text-neutral-500">
                        {proj.language && <span>{proj.language}</span>}
                        {typeof proj.stars === "number" && (
                          <span>{proj.stars} stars</span>
                        )}
                        {proj.url && (
                          <a
                            href={proj.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 text-black underline"
                          >
                            Repo
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                    {proj.description && (
                      <p className="mt-1 text-xs text-neutral-600">
                        {proj.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-neutral-500">
                No GitHub projects extracted. Add your GitHub URL and click
                Auto-Build & Save Profile.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
