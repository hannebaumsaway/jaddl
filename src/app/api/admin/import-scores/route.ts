import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { importWeekScores } from '@/lib/sleeper/import-service';
import { ADMIN_SESSION_COOKIE, verifySessionToken } from '@/lib/auth/session';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    // This endpoint writes games to the database, so it checks the session
    // itself rather than trusting the middleware matcher alone.
    const session = await verifySessionToken((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Sleeper reports its season as a string and the admin form passes that
    // straight through, so coerce here before anything compares years.
    const body = await request.json();
    const year = Number(body.year);
    const week = Number(body.week);

    if (!year || !week) {
      return NextResponse.json(
        { error: 'Year and week are required' },
        { status: 400 }
      );
    }

    if (!Number.isInteger(week) || week < 1 || week > 18) {
      return NextResponse.json(
        { error: 'Week must be between 1 and 18' },
        { status: 400 }
      );
    }

    const result = await importWeekScores(year, week);

    if (result.success) {
      return NextResponse.json(result);
    } else {
      return NextResponse.json(result, { status: 400 });
    }
  } catch (error) {
    console.error('Error in import-scores API:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
