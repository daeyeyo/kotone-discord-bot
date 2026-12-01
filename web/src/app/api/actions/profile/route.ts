import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import {
  handleActionError,
  requireAuthenticatedWriteSession,
} from "@/lib/api-helpers";
import { updatePlayerProfile } from "@/lib/db/mutations";

export async function POST(request: Request) {
  const authResult = await requireAuthenticatedWriteSession();
  if (authResult.errorResponse) return authResult.errorResponse;

  try {
    const body = (await request.json()) as {
      bio?: string | null;
      biases?: string[] | null;
      target?: {
        memberCode: string;
        era?: string | null;
        rarity?: string | null;
      } | null;
    };

    const result = updatePlayerProfile(authResult.user.id, {
      username: authResult.user.username,
      displayName: authResult.user.name,
      bio: body.bio,
      biases: body.biases,
      target: body.target,
    });

    revalidatePath("/collection");
    revalidatePath(`/profile/${authResult.user.id}`);
    revalidatePath("/");

    return NextResponse.json(result);
  } catch (error) {
    return handleActionError(error);
  }
}
