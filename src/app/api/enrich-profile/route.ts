import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateJson } from "@/lib/ai";

interface GithubUser {
  login: string;
  name: string | null;
  bio: string | null;
  location: string | null;
  blog: string | null;
  public_repos: number;
  followers: number;
}

interface GithubRepo {
  name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  topics?: string[];
  fork: boolean;
}

interface EnrichAiResult {
  skills: string[];
  master_resume_json: {
    summary?: string;
    contact?: Record<string, string>;
    preferred_roles?: string;
    skills?: string[];
    projects?: Array<{
      name: string;
      description: string;
      url?: string;
      language?: string;
      stars?: number;
    }>;
    experience?: Array<{
      title: string;
      organization: string;
      period?: string;
      details?: string;
    }>;
    education?: Array<{
      institution: string;
      degree?: string;
      period?: string;
      details?: string;
    }>;
    github_stats?: {
      username: string;
      public_repos: number;
      followers: number;
      bio?: string;
    };
  };
}

function extractGithubUsername(input: string): string | null {
  const trimmed = input.trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  const match = trimmed.match(
    /(?:github\.com\/|^@?)([a-zA-Z0-9-]+)(?:\/.*)?$/
  );
  return match?.[1] ?? null;
}

function deduplicateSkills(skills: unknown): string[] {
  if (!Array.isArray(skills)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of skills) {
    const s = String(item ?? "").trim();
    if (!s) continue;
    const key = s.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(s);
    }
  }
  return result;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized. Please sign in." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const full_name = String(body.full_name ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const contact_email = String(body.contact_email ?? user.email ?? "").trim();
    const location = String(body.location ?? "").trim();
    const github_url = String(body.github_url ?? "").trim();
    const linkedin_url = String(body.linkedin_url ?? "").trim();
    const instagram_url = String(body.instagram_url ?? "").trim();
    const portfolio_url = String(body.portfolio_url ?? "").trim();
    const preferred_roles = String(body.preferred_roles ?? "").trim();
    const raw_profile_summary = String(body.raw_profile_summary ?? "").trim();

    let githubUser: GithubUser | null = null;
    let githubRepos: GithubRepo[] = [];

    const username = extractGithubUsername(github_url);
    if (username) {
      const ghHeaders = {
        Accept: "application/vnd.github+json",
        "User-Agent": "AIGX-Job-Copilot",
      };

      const [userRes, reposRes] = await Promise.all([
        fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, {
          headers: ghHeaders,
          cache: "no-store",
        }),
        fetch(
          `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=15`,
          { headers: ghHeaders, cache: "no-store" }
        ),
      ]);

      if (userRes.ok) {
        githubUser = (await userRes.json()) as GithubUser;
      }
      if (reposRes.ok) {
        const rawRepos = (await reposRes.json()) as GithubRepo[];
        githubRepos = rawRepos
          .filter((r) => !r.fork)
          .map((r) => ({
            name: r.name,
            html_url: r.html_url,
            description: r.description,
            language: r.language,
            stargazers_count: r.stargazers_count,
            topics: r.topics ?? [],
            fork: r.fork,
          }));
      }
    }

    const prompt = `You are a strict, factual profile and resume synthesizer.
Synthesize the user's provided profile details, social links, raw bio/experience text, and real GitHub API data into a clean structured Master Profile.

STRICT RULES:
- NEVER invent, fabricate, or infer experience, companies, job titles, degrees, certifications, or skills not explicitly present in the input or GitHub data.
- Extract all real programming languages, frameworks, and tools mentioned in the user's text or GitHub repos/topics into a deduplicated "skills" array.
- Return ONLY a valid JSON object with these exact top-level keys:
  1. "skills": string[] (deduplicated technical and domain skills found in input or GitHub repos).
  2. "master_resume_json": {
       "summary": string (concise factual 2-3 sentence summary based strictly on provided info and GitHub bio/repos),
       "contact": {
         "full_name": string,
         "email": string,
         "phone": string,
         "location": string,
         "github_url": string,
         "linkedin_url": string,
         "instagram_url": string,
         "portfolio_url": string
       },
       "preferred_roles": string,
       "skills": string[],
       "projects": [{ "name": string, "description": string, "url": string, "language": string, "stars": number }],
       "experience": [{ "title": string, "organization": string, "period": string, "details": string }],
       "education": [{ "institution": string, "degree": string, "period": string, "details": string }],
       "github_stats": { "username": string, "public_repos": number, "followers": number, "bio": string } | null
     }

USER INPUT:
${JSON.stringify({
  full_name,
  contact_email,
  phone,
  location,
  github_url,
  linkedin_url,
  instagram_url,
  portfolio_url,
  preferred_roles,
  raw_profile_summary,
})}

GITHUB USER DATA:
${JSON.stringify(githubUser)}

GITHUB REPOSITORIES (non-fork, up to 15 most recently updated):
${JSON.stringify(githubRepos)}`;

    const aiResult = await generateJson<EnrichAiResult>(prompt);
    const skills = deduplicateSkills(
      aiResult.skills?.length
        ? aiResult.skills
        : aiResult.master_resume_json?.skills
    );

    const master_resume_json = {
      ...(aiResult.master_resume_json ?? {}),
      skills,
    };

    const { data: savedProfile, error: upsertError } = await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          full_name,
          phone,
          contact_email,
          location,
          github_url,
          linkedin_url,
          instagram_url,
          portfolio_url,
          preferred_roles,
          skills,
          raw_profile_summary,
          master_resume_json,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      )
      .select()
      .single();

    if (upsertError) {
      return NextResponse.json(
        { error: `Database error saving profile: ${upsertError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json(savedProfile, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected server error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
