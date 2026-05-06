import { NextResponse } from 'next/server';

// Catch-all for any sub-routes under /api/patients/* that don't exist
// Returns proper JSON to avoid parse errors from old cached client code
export async function GET() {
  return NextResponse.json(
    { error: 'Not found. This endpoint does not exist.' },
    { status: 404 }
  );
}

export async function POST() {
  return NextResponse.json(
    { error: 'Not found. This endpoint does not exist. Use /api/patients (without trailing path) for patient operations.' },
    { status: 404 }
  );
}

export async function PUT() {
  return NextResponse.json(
    { error: 'Not found. This endpoint does not exist.' },
    { status: 404 }
  );
}

export async function DELETE() {
  return NextResponse.json(
    { error: 'Not found. This endpoint does not exist.' },
    { status: 404 }
  );
}

export async function PATCH() {
  return NextResponse.json(
    { error: 'Not found. This endpoint does not exist.' },
    { status: 404 }
  );
}
