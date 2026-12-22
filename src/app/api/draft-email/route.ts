import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateText } from "@/lib/ai";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const email_text = String(body.email_text ?? "").trim();
    const company = String(body.company ?? "").trim();
    const role = String(body.role ?? "").trim();

    if (!email_text) {
      return NextResponse.json(
        { error: "Email text is required." },
        { status: 400 }
      );
    }

    const prompt = `Write a concise, professional plain-text email reply to this HR/recruiter message.
Context: Company "${company}", Role "${role}".
Keep it direct, polite, and ready to send without placeholders unless necessary. Return only the email reply text.

Incoming Email:
${email_text}`;

    const draft = await generateText(prompt);

    return new NextResponse(draft, {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected server error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
