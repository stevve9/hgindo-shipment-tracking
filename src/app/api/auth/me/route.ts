import { NextResponse } from "next/server";
import { getCurrentAgent } from "@/lib/auth";

export async function GET() {
  const session = await getCurrentAgent();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({
    authenticated: true,
    email: session.email,
    agent: session.agent,
    mode: session.mode,
  });
}
