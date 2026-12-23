import { NextResponse } from "next/server";
import { getActiveBankList } from "@/lib/bank-resolver";

export async function GET() {
  try {
    const { banks, source } = await getActiveBankList();
    return NextResponse.json(
      { banks, source },
      {
        headers: {
          "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
        },
      }
    );
  } catch {
    return NextResponse.json({ error: "Could not load bank list." }, { status: 500 });
  }
}
