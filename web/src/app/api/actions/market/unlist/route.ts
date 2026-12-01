import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import {
  handleActionError,
  requireAuthenticatedWriteSession,
} from "@/lib/api-helpers";
import { unlistCardFromMarket } from "@/lib/db/mutations";

export async function POST(request: Request) {
  const authResult = await requireAuthenticatedWriteSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  try {
    const body = (await request.json()) as { serial?: unknown };

    if (typeof body.serial !== "string") {
      return NextResponse.json(
        { error: "Provide `serial` (string)." },
        { status: 400 }
      );
    }

    const result = unlistCardFromMarket(authResult.user.id, body.serial);

    revalidatePath("/collection");
    revalidatePath(`/profile/${authResult.user.id}`);
    revalidatePath("/market");
    revalidatePath("/");

    return NextResponse.json(result);
  } catch (error) {
    return handleActionError(error);
  }
}
