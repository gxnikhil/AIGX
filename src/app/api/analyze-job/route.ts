import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateJson } from "@/lib/ai";

interface AnalyzeResult {
  match_score: number;
  missing_skills: string[];
  tailored_cv_md: string;
  cover_note: string;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized. Please sign in." }, { status: 401 });
    }

    const body = await request.json();
    const company = String(body.company ?? "").trim();
    const role = String(body.role ?? "").trim();
    const job_url = String(body.job_url ?? "").trim();
    const jd_text = String(body.jd_text ?? "").trim();

    if (!company || !role || !jd_text) {
      return NextResponse.json(
        { error: "Company, role, and job description are required." },
        { status: 400 }
      );
    }

    const { data: vaultProfile, error: profileError } = await supabase
      .from("profiles")
      .select("full_name, skills, preferred_roles, location, master_resume_json")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      return NextResponse.json(
        { error: `Failed to load Master Profile: ${profileError.message}` },
        { status: 500 }
      );
    }

    let profile: Record<string, unknown> | null = vaultProfile;
    if (!profile) {
      const { data: legacyProfile } = await supabase
        .from("master_profile")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      profile = legacyProfile;
    }

    if (!profile) {
      return NextResponse.json(
        {
          error:
            "Master Profile not found. Save your profile at /profile before analyzing jobs.",
        },
        { status: 400 }
      );
    }

    const prompt = `You are a strict, factual career analyst and resume editor.
Compare the candidate's Master Profile with the Target Job Description.

STRICT RULES:
- NEVER invent, fabricate, or imply skills, tools, job titles, companies, degrees, or metrics not explicitly present in the Master Profile.
- Only highlight and reorder real experience from the Master Profile that aligns with the job description.
- Return ONLY a valid JSON object with these exact keys:
  - "match_score": integer 0-100 reflecting realistic fit.
  - "missing_skills": array of strings listing key skills/requirements in the JD absent from the Master Profile.
  - "tailored_cv_md": string containing a clean Markdown resume tailored to this role using ONLY facts from the Master Profile.
  - "cover_note": string containing a concise, high-impact 1-2 paragraph cover note tailored to ${company} for ${role}, using ONLY real candidate facts.

CANDIDATE MASTER PROFILE:
${JSON.stringify({
  full_name: profile.full_name,
  skills: profile.skills,
  preferred_roles: profile.preferred_roles,
  preferred_locations: profile.preferred_locations,
  master_resume_json: profile.master_resume_json,
})}

TARGET JOB:
Company: ${company}
Role: ${role}
Job Description:
${jd_text}`;

    const analysis = await generateJson<AnalyzeResult>(prompt);
    const match_score = Math.max(
      0,
      Math.min(100, Math.round(Number(analysis.match_score) || 0))
    );

    const { data: job, error: insertError } = await supabase
      .from("jobs")
      .insert({
        user_id: user.id,
        company,
        role,
        job_url,
        jd_text,
        match_score,
        missing_skills: Array.isArray(analysis.missing_skills)
          ? analysis.missing_skills
          : [],
        tailored_cv_md: analysis.tailored_cv_md ?? "",
        cover_note: analysis.cover_note ?? "",
        status: "saved",
      })
      .select()
      .single();

    if (insertError) {
      return NextResponse.json(
        { error: `Database error saving job: ${insertError.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json(job, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected server error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
