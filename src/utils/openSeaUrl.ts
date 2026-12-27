import { OPENSEA_WEB_BASE_URL } from "../config/env";

export const openSeaUrl = (label: string) =>
  `${OPENSEA_WEB_BASE_URL}/ens/${encodeURIComponent(label)}.eth`;
