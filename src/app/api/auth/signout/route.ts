import { NextResponse } from "next/server";
import { signOutAgent } from "@/lib/auth";

export async function POST() {
  await signOutAgent();
  return NextResponse.json({ ok: true });
}
