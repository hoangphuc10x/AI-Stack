import { NextRequest, NextResponse } from 'next/server';

// Proxy the details of a single conversation (including messages) from NestJS.
const API_URL = process.env.API_URL ?? 'http://localhost:4000';

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    const res = await fetch(`${API_URL}/conversations/${params.id}`, {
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
