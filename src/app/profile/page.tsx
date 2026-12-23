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
  } | null;
  updated_at: string | null;
}

const CARD_BASE =
  "rounded-[24px] border border-black/[0.06] bg-white shadow-[0_2px_10px_rgba(0,0,0,0.03),0_12px_32px_rgba(0,0,0,0.04)]";

const INPUT_CLASS =
  "w-full rounded-2xl border border-transparent bg-[#F5F5F7] px-4 py-2.5 text-[14px] text-[#1D1D1F] placeholder:text-[#86868B] transition-colors focus:border-[#0071E3] focus:bg-white focus:outline-none";

const LABEL_CLASS =
  "mb-1.5 block text-[12px] font-medium text-[#6E6E73]";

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
    return (
      <div className="h-64 animate-pulse rounded-[24px] bg-white/70" />
    );
  }

  if (!signedIn) {
    return (
      <div className={`${CARD_BASE} mx-auto max-w-xl p-10 text-center`}>
        <h1 className="text-xl font-semibold tracking-tight text-[#1D1D1F]">
          Profile Vault
        </h1>
        <p className="mt-2 text-[14px] text-[#6E6E73]">
          Sign in with Google to build and save your Master Profile.
        </p>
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
    <div className="space-y-8">
      <div>
        <p className="text-[12px] font-medium uppercase tracking-widest text-[#86868B]">
          Identity
        </p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#1D1D1F]">
          Profile Vault
        </h1>
        <p className="mt-1 text-[15px] text-[#6E6E73]">
          Connect your GitHub, links, and experience to synthesize your
          Master Profile.
        </p>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className={`${CARD_BASE} space-y-5 p-6 sm:p-8 lg:col-span-7`}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Contact Email</label>
              <input
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Phone Number</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 000 0000"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="City, Country / Remote"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>GitHub URL</label>
              <input
                type="text"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/username"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>LinkedIn URL</label>
              <input
                type="url"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://linkedin.com/in/username"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Instagram URL</label>
              <input
                type="url"
                value={instagramUrl}
                onChange={(e) => setInstagramUrl(e.target.value)}
                placeholder="https://instagram.com/username"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className={LABEL_CLASS}>Portfolio URL</label>
              <input
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://yoursite.com"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div>
            <label className={LABEL_CLASS}>Preferred Roles</label>
            <input
              type="text"
              value={preferredRoles}
              onChange={(e) => setPreferredRoles(e.target.value)}
              placeholder="Full Stack Engineer, AI Engineer"
              className={INPUT_CLASS}
            />
          </div>

          <div>
            <label className={LABEL_CLASS}>
              Extra Bio / Education / Internship / Experience
            </label>
            <textarea
              rows={7}
              value={rawSummary}
              onChange={(e) => setRawSummary(e.target.value)}
              placeholder="Paste your education, internships, work experience, achievements, and skills..."
              className={INPUT_CLASS}
            />
          </div>

          {error && (
            <p className="rounded-2xl border border-black/[0.12] bg-[#F5F5F7] px-4 py-3 text-[13px] text-[#1D1D1F]">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-full bg-[#0071E3] px-5 py-2.5 text-[13px] font-medium text-white transition-colors hover:bg-[#0077ED] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {saving ? "Building & Saving..." : "Auto-Build & Save Profile"}
            </button>
            {message && (
              <span className="text-[13px] text-[#6E6E73]">{message}</span>
            )}
          </div>
        </form>

        <aside className={`${CARD_BASE} space-y-6 p-6 sm:p-7 lg:sticky lg:top-20 lg:col-span-5`}>
          {savedProfile ? (
            <>
              <div className="border-b border-black/[0.06] pb-4">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[#86868B]">
                  Master Profile Preview
                </p>
                <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-[#1D1D1F]">
                  {savedProfile.full_name || "Unnamed"}
                </h2>
                <p className="mt-0.5 text-[13px] text-[#6E6E73]">
                  {[savedProfile.location, savedProfile.contact_email]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>

              {savedProfile.master_resume_json?.summary && (
                <p className="text-[13px] leading-relaxed text-[#1D1D1F]">
                  {savedProfile.master_resume_json.summary}
                </p>
              )}

              {contactLinks.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {contactLinks.map((item) => (
                    <a
                      key={item.label}
                      href={item.url!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-full border border-black/[0.08] bg-[#F5F5F7] px-3 py-1 text-[12px] font-medium text-[#1D1D1F] transition-colors hover:bg-black/[0.06]"
                    >
                      {item.label}
                      <ExternalLink className="h-3 w-3 text-[#6E6E73]" />
                    </a>
                  ))}
                </div>
              )}

              <div>
                <h3 className="mb-2.5 text-[12px] font-medium text-[#86868B]">
                  Detected Skills ({skills.length})
                </h3>
                {skills.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-[#F5F5F7] px-3 py-1 text-[12px] font-medium text-[#1D1D1F]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[13px] text-[#86868B]">
                    No skills detected yet.
                  </p>
                )}
              </div>

              <div>
                <h3 className="mb-2.5 text-[12px] font-medium text-[#86868B]">
                  GitHub Projects ({projects.length})
                </h3>
                {projects.length > 0 ? (
                  <div className="space-y-2.5">
                    {projects.slice(0, 6).map((proj) => (
                      <div
                        key={proj.name}
                        className="rounded-2xl bg-[#F5F5F7] p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-[#1D1D1F]">
                            {proj.name}
                          </span>
                          <div className="flex items-center gap-2 text-[11px] text-[#86868B]">
                            {proj.language && <span>{proj.language}</span>}
                            {proj.url && (
                              <a
                                href={proj.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-0.5 text-[#0071E3] hover:underline"
                              >
                                Repo
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        </div>
                        {proj.description && (
                          <p className="mt-1 text-[12px] leading-relaxed text-[#6E6E73]">
                            {proj.description}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[13px] text-[#86868B]">
                    Add your GitHub URL to extract projects.
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="py-8 text-center">
              <p className="text-[14px] font-medium text-[#1D1D1F]">
                Your Master Profile Preview
              </p>
              <p className="mt-1.5 text-[13px] text-[#6E6E73]">
                Fill out your details and click Auto-Build & Save Profile to
                see extracted skills and GitHub projects here.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
