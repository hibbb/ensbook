import { defineConfig } from "@wagmi/cli";
import { react } from "@wagmi/cli/plugins";

// 1. 动态导入新的配置中心
// 注意：这里我们使用 import() 动态加载，因为它是一个 TS 文件
const { MAINNET_CONTRACTS } = await import("./src/config/contracts");

export default defineConfig({
  // 输出路径 (你可以根据喜好改为 src/generated.ts)
  out: "src/wagmi-generated/index.ts",

  contracts: [
    {
      name: "EnsRegistry",
      abi: (await import("./src/abis/EnsRegistry.json")).default,
      address: { 1: MAINNET_CONTRACTS.ENS_REGISTRY },
    },
    {
      name: "EthRegistrar",
      abi: (await import("./src/abis/EthRegistrar.json")).default,
      address: { 1: MAINNET_CONTRACTS.ETH_REGISTRAR },
    },
    {
      name: "EnsNameWrapper",
      abi: (await import("./src/abis/EnsNameWrapper.json")).default,
      address: { 1: MAINNET_CONTRACTS.ENS_NAME_WRAPPER },
    },
    {
      name: "EnsV2EthRegistry",
      abi: (await import("./src/abis/EnsV2EthRegistry.json")).default,
      address: { 1: MAINNET_CONTRACTS.ENS_V2_ETH_REGISTRY },
    },
    // --- Chainlink 价格喂价 ---
    {
      name: "EthPriceFeed",
      abi: (await import("./src/abis/EthPriceFeed.json")).default,
      address: { 1: MAINNET_CONTRACTS.ETH_PRICE_FEED },
    },
  ],

  plugins: [react()],
});
