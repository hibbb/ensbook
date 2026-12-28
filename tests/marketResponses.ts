import type { MarketSide } from "../src/services/market/opensea";

export function emptyMarketResponse(side: MarketSide, tokenId: string) {
  return Response.json(
    {
      codes: ["NOT_FOUND"],
      errors: [`No ${side} found for NFT ${tokenId} in collection ens`],
    },
    { status: 404 },
  );
}
