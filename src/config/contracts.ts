// src/config/contracts.ts
import { type Address } from "viem";

export interface ContractAddresses {
  ENS_REGISTRY: Address;
  ETH_REGISTRAR: Address;
  ENS_NAME_WRAPPER: Address;
  ENS_PUBLIC_RESOLVER: Address;
  ENS_V2_ETH_REGISTRY: Address;
}

// 主网地址配置
// 注意：只要字符串符合 0x 开头且格式正确，TS 会自动判定它符合 Address 类型
export const MAINNET_CONTRACTS: ContractAddresses = {
  ENS_REGISTRY: "0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e",
  ETH_REGISTRAR: "0x57f1887a8BF19b14fC0dF6Fd9B2acc9Af147eA85",
  ENS_NAME_WRAPPER: "0xD4416b13d2b3a9aBae7AcD5D6C2BbDBE25686401",
  ENS_PUBLIC_RESOLVER: "0x231b0Ee14048e9dCcD1d247744d114a4EB5E8E63",
  ENS_V2_ETH_REGISTRY: "0xf60aba43e1f7f3dab1186ff03b561401c9df85e2",
};

// https://docs.ens.domains/learn/deployments/
export const ENS_V2_MAINNET = {
  resolverFactory: "0x77510ba162dfea3d8989e3f0928a691b345730d2",
  registryFactory: "0x6b9bcaad92b05ed24d3e01950048b73e8633053f",
  permissionedResolver: "0x565b0f456a04ac9b48758190e90030623cff57c5",
  userRegistry: "0x3269b830b61b3186dc6d2f57cab118e2fbc3e2df",
  legacyUserRegistry: "0xfaa23592aca10a6d8875b18ea86954e8eb6d8d72",
  wrapperRegistry: "0xe86a4ef4d7a210aaa1d6a9594fc7add7cd2cf888",
  v1Mirror: "0x394d8eb4a4fdf599384deab25f31d111d755c398",
  publicResolverV2: "0x66f9f566ff2f26309c1bd9134388478a801da3e1",
} as const;
