import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LOGIN_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const SESSION_MAX_AGE_SECONDS = 28_800;

interface LoginRequestBody {
  password: string;
}

function isLoginRequestBody(value: unknown): value is LoginRequestBody {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const record = value as Record<string, unknown>;
  return typeof record.password === "string";
}

function passwordDigest(password: string): Buffer {
  return createHash("sha256").update(password).digest();
}

function isPasswordCorrect(submittedPassword: string, expectedPassword: string): boolean {
  return timingSafeEqual(passwordDigest(submittedPassword), passwordDigest(expectedPassword));
}

export async function POST(request: Request) {
  try {
    const rateLimitResponse = rateLimit(request, {
      namespace: "auth:login",
      limit: 5,
      windowMs: LOGIN_RATE_LIMIT_WINDOW_MS
    });

    if (rateLimitResponse) {
      return rateLimitResponse;
    }

    const configuredPassword = process.env.APP_PASSWORD;
    if (!configuredPassword) {
      return NextResponse.json({ error: "Server misconfigured" }, { status: 500 });
    }

    const body: unknown = await request.json();
    if (!isLoginRequestBody(body)) {
      return NextResponse.json({ error: "Incorrect password" }, { status: 401 });
    }

    if (!isPasswordCorrect(body.password, configuredPassword)) {
      return NextResponse.json({ error: "Incorrect password" }, { status: 401 });
    }

    const response = NextResponse.json({ success: true });
    response.cookies.set("lexai_session", "authenticated", {
      httpOnly: true,
      sameSite: "strict",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
      secure: process.env.NODE_ENV === "production"
    });

    return response;
  } catch (error) {
    console.error("Failed to log in:", error);
    return NextResponse.json({ error: "Incorrect password" }, { status: 401 });
  }
}
