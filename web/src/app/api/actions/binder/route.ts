import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import {
  handleActionError,
  requireAuthenticatedWriteSession,
} from "@/lib/api-helpers";
import { toggleCardBinder } from "@/lib/db/mutations";

export async function POST(request: Request) {
  const authResult = await requireAuthenticatedWriteSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  try {
    const body = (await request.json()) as {
      serial?: unknown;
      inBinder?: unknown;
    };

    if (typeof body.serial !== "string" || typeof body.inBinder !== "boolean") {
      return NextResponse.json(
        { error: "Provide `serial` (string) and `inBinder` (boolean)." },
        { status: 400 }
      );
    }

    const result = toggleCardBinder(
      authResult.user.id,
      body.serial,
      body.inBinder
    );

    revalidatePath("/collection");
    revalidatePath(`/profile/${authResult.user.id}`);

    return NextResponse.json(result);
  } catch (error) {
    return handleActionError(error);
  }
}
