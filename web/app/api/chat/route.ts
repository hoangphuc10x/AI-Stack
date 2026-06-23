import { NextRequest, NextResponse } from 'next/server';

// Server-side route handler: receives requests from the browser and forwards
// them to NestJS. This way the browser always calls the same origin -> no CORS issues.
const API_URL = process.env.API_URL ?? 'http://localhost:4000';

export async function POST(req: NextRequest) {
  const body = await req.json();

  try {
    const res = await fetch(`${API_URL}/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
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
