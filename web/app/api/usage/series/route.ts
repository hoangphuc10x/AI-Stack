import { NextRequest, NextResponse } from 'next/server';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

export async function GET(req: NextRequest) {
  const days = req.nextUrl.searchParams.get('days') ?? '7';
  try {
    const res = await fetch(`${API_URL}/usage/series?days=${days}`, {
      cache: 'no-store',
    });
    return NextResponse.json(await res.json(), { status: res.status });
  } catch (e) {
    return NextResponse.json(
      { error: `Failed to call API: ${String(e)}` },
      { status: 502 },
    );
  }
}
