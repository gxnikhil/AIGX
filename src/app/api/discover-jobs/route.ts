import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateJson } from "@/lib/ai";

interface SearchIntent {
  search_queries: string[];
  role_summary: string;
  must_have_skills: string[];
}

interface TavilyResult {
  title?: string;
  url?: string;
  content?: string;
}

interface TavilyResponse {
  results?: TavilyResult[];
}

export interface DiscoveredOpportunity {
  title: string;
  company: string;
  url: string;
  snippet: string;
  opportunity_type: "job" | "internship" | "freelance";
  match_score: number;
  match_reason: string;
  apply_email: string | null;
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

    const tavilyKey = process.env.TAVILY_API_KEY?.trim();
    if (!tavilyKey) {
      return NextResponse.json(
        { error: "TAVILY_API_KEY is missing in .env.local." },
        { status: 500 }
      );
    }

    const body = await request.json();
    const prompt = String(body.prompt ?? "").trim();
    if (!prompt) {
      return NextResponse.json(
        { error: "Please enter a prompt to discover opportunities." },
        { status: 400 }
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("skills, preferred_roles, master_resume_json")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      return NextResponse.json(
        { error: `Failed to load profile: ${profileError.message}` },
        { status: 500 }
      );
    }

    if (!profile) {
      return NextResponse.json(
        {
          error:
            "Save your Profile Vault at /profile before discovering opportunities.",
        },
        { status: 400 }
      );
    }

    const intentPrompt = `You are a search strategist for tech jobs, internships, and freelance gigs.
Convert the user's English or Hinglish prompt into targeted English web search queries.

Return ONLY a valid JSON object with these exact keys:
- "search_queries": array of 2 to 3 concise, high-signal English search queries covering jobs, internships, or freelance gigs as implied by the prompt (include terms like hiring, apply, remote, internship, freelance where relevant).
- "role_summary": 1-2 line English summary of what the user is looking for.
- "must_have_skills": array of key skills extracted from the prompt.

User Prompt:
${prompt}

User Preferred Roles (context):
${profile.preferred_roles ?? ""}`;

    const intent = await generateJson<SearchIntent>(intentPrompt);
    const queries = Array.isArray(intent.search_queries)
      ? intent.search_queries
          .map((q) => String(q).trim())
          .filter(Boolean)
          .slice(0, 3)
      : [];

    if (queries.length === 0) {
      return NextResponse.json(
        { error: "Could not generate search queries from your prompt." },
        { status: 400 }
      );
    }

    const searchResponses = await Promise.all(
      queries.map(async (query) => {
        const res = await fetch("https://api.tavily.com/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            api_key: tavilyKey,
            query,
            max_results: 5,
            search_depth: "basic",
          }),
        });

        if (!res.ok) {
          const errText = await res.text();
          throw new Error(`Tavily search failed (${res.status}): ${errText}`);
        }

        return (await res.json()) as TavilyResponse;
      })
    );

    const seenUrls = new Set<string>();
    const rawResults: Array<{ title: string; url: string; snippet: string }> =
      [];

    for (const sr of searchResponses) {
      for (const item of sr.results ?? []) {
        const url = String(item.url ?? "").trim();
        if (!url) continue;
        const norm = url.replace(/\/+$/, "").toLowerCase();
        if (seenUrls.has(norm)) continue;
        seenUrls.add(norm);
        rawResults.push({
          title: String(item.title ?? "").trim(),
          url,
          snippet: String(item.content ?? "").trim().slice(0, 600),
        });
      }
    }

    if (rawResults.length === 0) {
      return NextResponse.json({
        intent: {
          search_queries: queries,
          role_summary: intent.role_summary ?? "",
          must_have_skills: Array.isArray(intent.must_have_skills)
            ? intent.must_have_skills
            : [],
        },
        results: [],
      });
    }

    const rankPrompt = `You are a strict career opportunity ranker.
Evaluate each web search result against the user's saved profile and search intent.

STRICT RULES:
- Return ONLY a valid JSON object with a single key "results" containing an array of scored opportunities.
- Preserve the exact "url" from each input item.
- "title": clean role/opportunity title.
- "company": company or platform/client name inferred from title/snippet/domain (or "Unknown" if unclear).
- "snippet": concise 1-2 sentence summary from the input snippet.
- "opportunity_type": strictly one of "job", "internship", or "freelance".
- "match_score": integer 0-100 based on alignment with the user's skills, preferred_roles, and master_resume_json.
- "match_reason": concise 1-line explanation of why it fits or what is missing.
- "apply_email": string ONLY if an explicit email address appears in the snippet; otherwise null. NEVER invent an email.

USER PROFILE:
${JSON.stringify({
  skills: profile.skills,
  preferred_roles: profile.preferred_roles,
  master_resume_json: profile.master_resume_json,
})}

SEARCH INTENT:
${JSON.stringify(intent)}

SEARCH RESULTS:
${JSON.stringify(rawResults)}`;

    const ranked = await generateJson<{ results: DiscoveredOpportunity[] }>(
      rankPrompt
    );

    const results: DiscoveredOpportunity[] = (ranked.results ?? [])
      .map((r) => {
        const type: DiscoveredOpportunity["opportunity_type"] =
          r.opportunity_type === "internship" ||
          r.opportunity_type === "freelance"
            ? r.opportunity_type
            : "job";
        return {
          title: String(r.title ?? "").trim() || "Untitled Opportunity",
          company: String(r.company ?? "").trim() || "Unknown",
          url: String(r.url ?? "").trim(),
          snippet: String(r.snippet ?? "").trim(),
          opportunity_type: type,
          match_score: Math.max(
            0,
            Math.min(100, Math.round(Number(r.match_score) || 0))
          ),
          match_reason: String(r.match_reason ?? "").trim(),
          apply_email:
            typeof r.apply_email === "string" && r.apply_email.includes("@")
              ? r.apply_email.trim()
              : null,
        };
      })
      .filter((r) => Boolean(r.url))
      .sort((a, b) => b.match_score - a.match_score);

    return NextResponse.json({
      intent: {
        search_queries: queries,
        role_summary: intent.role_summary ?? "",
        must_have_skills: Array.isArray(intent.must_have_skills)
          ? intent.must_have_skills
          : [],
      },
      results,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected server error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
