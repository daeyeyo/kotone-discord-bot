import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import {
  handleActionError,
  requireAuthenticatedWriteSession,
} from "@/lib/api-helpers";
import { listCardOnMarket } from "@/lib/db/mutations";

export async function POST(request: Request) {
  const authResult = await requireAuthenticatedWriteSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  try {
    const body = (await request.json()) as {
      serial?: unknown;
      price?: unknown;
    };

    if (typeof body.serial !== "string" || typeof body.price !== "number") {
      return NextResponse.json(
        { error: "Provide `serial` (string) and `price` (integer)." },
        { status: 400 }
      );
    }

    const result = listCardOnMarket(
      authResult.user.id,
      body.serial,
      body.price
    );

    revalidatePath("/collection");
    revalidatePath(`/profile/${authResult.user.id}`);
    revalidatePath("/market");
    revalidatePath("/");

    return NextResponse.json(result);
  } catch (error) {
    return handleActionError(error);
  }
}
