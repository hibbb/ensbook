// src/config/contracts.ts
import { type Address } from "viem";

export interface ContractAddresses {
  ENS_REGISTRY: Address;
  ETH_REGISTRAR: Address;
  ENS_NAME_WRAPPER: Address;
  ENS_PUBLIC_RESOLVER: Address;
  ENS_V2_ETH_REGISTRY: Address;
  ENS_PREMIUM_PRICE: Address;
  ETH_PRICE_FEED: Address;
}

// 主网地址配置
// 注意：只要字符串符合 0x 开头且格式正确，TS 会自动判定它符合 Address 类型
export const MAINNET_CONTRACTS: ContractAddresses = {
  ENS_REGISTRY: "0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e",
  ETH_REGISTRAR: "0x57f1887a8BF19b14fC0dF6Fd9B2acc9Af147eA85",
  ENS_NAME_WRAPPER: "0xD4416b13d2b3a9aBae7AcD5D6C2BbDBE25686401",
  ENS_PUBLIC_RESOLVER: "0x231b0Ee14048e9dCcD1d247744d114a4EB5E8E63",
  ENS_V2_ETH_REGISTRY: "0xf60aba43e1f7f3dab1186ff03b561401c9df85e2",
  ENS_PREMIUM_PRICE: "0x7542565191d074ce84fbfa92cae13acb84788ca9",
  ETH_PRICE_FEED: "0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419",
};
