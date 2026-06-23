import { NextResponse } from 'next/server';

// Proxy the conversation list from NestJS (server-side -> no CORS issues).
const API_URL = process.env.API_URL ?? 'http://localhost:4000';

export async function GET() {
  try {
    const res = await fetch(`${API_URL}/conversations`, {
      cache: 'no-store',
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (e) {
    return NextResponse.json(
      { error: `Failed to call API: ${String(e)}` },
      { status: 502 },
    );
  }
}
