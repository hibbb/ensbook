// src/utils/lookupProvider.ts

import type { NameRecord } from "../types/ensNames";
import * as ensUtils from "./ens";
import type { TFunction } from "i18next";
import { ETHERSCAN_BASE_URL, OPENSEA_WEB_BASE_URL } from "../config/env";

import web3bioIcon from "../assets/lookups/web3bio-dark.svg";
import etherscanIcon from "../assets/lookups/etherscan-dark.svg";
import openseaIcon from "../assets/lookups/opensea-dark.svg";
import grailsIcon from "../assets/lookups/grails-light.png";
import limoIcon from "../assets/lookups/limo-dark.svg";
import dnbrowserIcon from "../assets/lookups/dnbrowser-light.png";
import ensAppIcon from "../assets/lookups/ens-app-light.png";
import ensExplorerIcon from "../assets/lookups/ens-explorer-light.png";

/**
 * 外部链接项定义接口
 */
interface LookupItem {
  key: string;
  name: string;
  getLabel: (record: NameRecord, t: TFunction) => string;
  icon: string;
  getLink: (record: NameRecord) => string;
  shouldShow: (record: NameRecord) => boolean;
}

export const LOOKUP_LINKS: LookupItem[] = [
  {
    key: "ENSApp",
    name: "ENS App",
    getLabel: (r, t) => t("lookup.ens_app", { label: r.label }),
    icon: ensAppIcon,
    shouldShow: () => true,
    getLink: (r) => ensUtils.ensAppUrl(r.label),
  },
  {
    key: "ENSExplorer",
    name: "ENS Explorer",
    getLabel: (r, t) => t("lookup.ens_explorer", { label: r.label }),
    icon: ensExplorerIcon,
    shouldShow: () => true,
    getLink: (r) =>
      `https://explorer.ens.domains/${encodeURIComponent(r.label)}.eth`,
  },
  {
    key: "Web3bio",
    name: "Web3.bio",
    getLabel: (r, t) => t("lookup.web3bio", { label: r.label }),
    icon: web3bioIcon,
    shouldShow: (r) => ensUtils.isRenewable(r.status) || r.status === "Unknown",
    getLink: (r) => `https://web3.bio/${r.label}.eth`,
  },
  {
    key: "EtherScan",
    name: "Etherscan",
    getLabel: (r, t) => t("lookup.etherscan", { label: r.label }),
    icon: etherscanIcon,
    shouldShow: (r) => !!ensUtils.currentAsset(r),
    getLink: (r) => {
      const asset = ensUtils.currentAsset(r);
      return asset
        ? `${ETHERSCAN_BASE_URL}/nft/${asset.contract}/${asset.tokenId}`
        : "";
    },
  },
  {
    key: "Opensea",
    name: "OpenSea",
    getLabel: (r, t) => t("lookup.opensea", { label: r.label }),
    icon: openseaIcon,
    shouldShow: (r) => !!ensUtils.currentAsset(r),
    getLink: (r) => {
      const asset = ensUtils.currentAsset(r);
      return asset
        ? `${OPENSEA_WEB_BASE_URL}/assets/ethereum/${asset.contract}/${asset.tokenId}`
        : "";
    },
  },
  {
    key: "Grails",
    name: "Grails",
    getLabel: (r, t) => t("lookup.grails", { label: r.label }),
    icon: grailsIcon,
    shouldShow: () => true,
    getLink: (r) => `https://grails.app/${r.label}.eth`,
  },
  {
    key: "LinkETH",
    name: "ETH.LIMO",
    getLabel: (r, t) => t("lookup.limo", { label: r.label }),
    icon: limoIcon,
    shouldShow: (r) =>
      ensUtils.isActive(r.status) ||
      r.status === "Unknown" ||
      (ensUtils.isGrace(r.status) && r.protocol !== "v2"),
    getLink: (r) => `https://${r.label}.eth.limo/`,
  },
  {
    key: "DNSRelated",
    name: "DNBROWSER",
    getLabel: (r, t) => t("lookup.dns", { label: r.label }),
    icon: dnbrowserIcon,
    shouldShow: () => true,
    getLink: (r) =>
      `https://dnbrowser.com/?q=${encodeURIComponent(r.label)}&mode=exact&multi=false`,
  },
];

export const getAvailableLookups = (record: NameRecord): LookupItem[] => {
  return LOOKUP_LINKS.filter((item) => item.shouldShow(record));
};
