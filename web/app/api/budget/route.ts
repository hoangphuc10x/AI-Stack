import { NextRequest, NextResponse } from 'next/server';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

export async function GET() {
  try {
    const res = await fetch(`${API_URL}/budget`, { cache: 'no-store' });
    return NextResponse.json(await res.json(), { status: res.status });
  } catch (e) {
    return NextResponse.json(
      { error: `Failed to call API: ${String(e)}` },
      { status: 502 },
    );
  }
}

export async function PUT(req: NextRequest) {
  const body = await req.json();
  try {
    const res = await fetch(`${API_URL}/budget`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    return NextResponse.json(await res.json(), { status: res.status });
  } catch (e) {
    return NextResponse.json(
      { error: `Failed to call API: ${String(e)}` },
      { status: 502 },
    );
  }
}
