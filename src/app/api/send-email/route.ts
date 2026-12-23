import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function toHtmlEmail(bodyText: string): string {
  const paragraphs = bodyText
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px 0;">${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`)
    .join("");
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#111111;">${paragraphs}</div>`;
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

    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (!resendKey) {
      return NextResponse.json(
        { error: "RESEND_API_KEY is missing in .env.local." },
        { status: 500 }
      );
    }

    const body = await request.json();
    const jobId = String(body.jobId ?? "").trim();
    const toEmail = String(body.toEmail ?? "").trim();
    const subject = String(body.subject ?? "").trim();
    const bodyText = String(body.bodyText ?? "").trim();

    if (!toEmail || !subject || !bodyText) {
      return NextResponse.json(
        { error: "Recipient email, subject, and message body are required." },
        { status: 400 }
      );
    }

    const from =
      process.env.RESEND_FROM_EMAIL?.trim() || "AIGX <onboarding@resend.dev>";

    const resendPayload: Record<string, unknown> = {
      from,
      to: [toEmail],
      subject,
      text: bodyText,
      html: toHtmlEmail(bodyText),
    };

    if (user.email) {
      resendPayload.reply_to = user.email;
    }

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(resendPayload),
    });

    const resendData = (await resendRes.json()) as {
      id?: string;
      message?: string;
      error?: string;
    };

    if (!resendRes.ok) {
      return NextResponse.json(
        {
          error:
            resendData.message ??
            resendData.error ??
            `Resend API error (${resendRes.status}).`,
        },
        { status: resendRes.status }
      );
    }

    if (jobId) {
      await supabase
        .from("jobs")
        .update({ status: "applied" })
        .eq("id", jobId)
        .eq("user_id", user.id);
    }

    return NextResponse.json({
      success: true,
      id: resendData.id ?? null,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected server error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
