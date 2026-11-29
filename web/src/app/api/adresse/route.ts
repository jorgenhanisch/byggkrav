import type { NextRequest } from "next/server";

import { sokAdresser } from "@/lib/adresse";

/**
 * GET /api/adresse?sok=karl+johans+gate+22
 * Slår opp adresser hos Kartverket. Svarer alltid med { adresser, feil? } – også når
 * Kartverket er nede (da med status 503), slik at klienten aldri får en uventet respons.
 */
export async function GET(req: NextRequest) {
  const sok = req.nextUrl.searchParams.get("sok") ?? "";
  const svar = await sokAdresser(sok);
  return Response.json(svar, {
    status: svar.feil ? 503 : 200,
    headers: { "Cache-Control": "no-store" },
  });
}
