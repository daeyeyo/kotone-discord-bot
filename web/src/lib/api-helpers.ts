import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { SqliteActionError, isWebWritesEnabled } from "@/lib/db/client";

export interface AuthenticatedWriteUser {
  id: string;
  username: string | null;
  name: string | null;
}

export async function requireAuthenticatedWriteSession(): Promise<
  | { user: AuthenticatedWriteUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse }
> {
  if (!isWebWritesEnabled()) {
    return {
      errorResponse: NextResponse.json(
        {
          error:
            "Interactive web actions are disabled (ENABLE_WEB_WRITES=false).",
        },
        { status: 403 }
      ),
    };
  }

  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return {
      errorResponse: NextResponse.json(
        { error: "Sign in with Discord to perform this action." },
        { status: 401 }
      ),
    };
  }

  return {
    user: {
      id: userId,
      username: session.user.username ?? null,
      name: session.user.name ?? null,
    },
  };
}

export function handleActionError(error: unknown): NextResponse {
  if (error instanceof SqliteActionError) {
    return NextResponse.json(
      { error: error.message },
      { status: error.status }
    );
  }

  const message =
    error instanceof Error ? error.message : "Unexpected database error.";
  if (
    message.toLowerCase().includes("database is locked") ||
    message.toLowerCase().includes("sqlite_busy")
  ) {
    return NextResponse.json(
      { error: "Database is busy right now. Please try again in a moment." },
      { status: 503 }
    );
  }

  console.error("[web-action] Error:", error);
  return NextResponse.json(
    { error: "Could not complete the requested action." },
    { status: 500 }
  );
}
