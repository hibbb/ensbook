import { createUseReadContract } from "wagmi/codegen";

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// EnsNameWrapper
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0xD4416b13d2b3a9aBae7AcD5D6C2BbDBE25686401)
 */
export const ensNameWrapperAbi = [
  {
    type: "function",
    inputs: [{ name: "id", internalType: "uint256", type: "uint256" }],
    name: "ownerOf",
    outputs: [{ name: "owner", internalType: "address", type: "address" }],
    stateMutability: "view",
  },
] as const;

/**
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0xD4416b13d2b3a9aBae7AcD5D6C2BbDBE25686401)
 */
export const ensNameWrapperAddress = {
  1: "0xD4416b13d2b3a9aBae7AcD5D6C2BbDBE25686401",
} as const;

/**
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0xD4416b13d2b3a9aBae7AcD5D6C2BbDBE25686401)
 */
export const ensNameWrapperConfig = {
  address: ensNameWrapperAddress,
  abi: ensNameWrapperAbi,
} as const;

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// EnsRegistry
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e)
 */
export const ensRegistryAbi = [
  {
    constant: true,
    payable: false,
    type: "function",
    inputs: [{ name: "node", type: "bytes32" }],
    name: "owner",
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
  },
] as const;

/**
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e)
 */
export const ensRegistryAddress = {
  1: "0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e",
} as const;

/**
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e)
 */
export const ensRegistryConfig = {
  address: ensRegistryAddress,
  abi: ensRegistryAbi,
} as const;

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// EnsV2EthRegistry
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0xf60aba43e1f7f3dab1186ff03b561401c9df85e2)
 */
export const ensV2EthRegistryAbi = [
  {
    type: "function",
    inputs: [{ name: "anyId", type: "uint256" }],
    name: "getState",
    outputs: [
      {
        name: "state",
        type: "tuple",
        components: [
          { name: "status", type: "uint8" },
          { name: "expiry", type: "uint64" },
          { name: "latestOwner", type: "address" },
          { name: "tokenId", type: "uint256" },
          { name: "resource", type: "uint256" },
        ],
      },
    ],
    stateMutability: "view",
  },
] as const;

/**
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0xf60aba43e1f7f3dab1186ff03b561401c9df85e2)
 */
export const ensV2EthRegistryAddress = {
  1: "0xf60aba43E1f7F3DAB1186Ff03B561401C9Df85E2",
} as const;

/**
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0xf60aba43e1f7f3dab1186ff03b561401c9df85e2)
 */
export const ensV2EthRegistryConfig = {
  address: ensV2EthRegistryAddress,
  abi: ensV2EthRegistryAbi,
} as const;

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// EthPriceFeed
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419)
 */
export const ethPriceFeedAbi = [
  {
    type: "function",
    inputs: [],
    name: "latestAnswer",
    outputs: [{ name: "", internalType: "int256", type: "int256" }],
    stateMutability: "view",
  },
] as const;

/**
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419)
 */
export const ethPriceFeedAddress = {
  1: "0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419",
} as const;

/**
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419)
 */
export const ethPriceFeedConfig = {
  address: ethPriceFeedAddress,
  abi: ethPriceFeedAbi,
} as const;

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// EthRegistrar
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x57f1887a8BF19b14fC0dF6Fd9B2acc9Af147eA85)
 */
export const ethRegistrarAbi = [
  {
    constant: true,
    payable: false,
    type: "function",
    inputs: [{ name: "id", internalType: "uint256", type: "uint256" }],
    name: "nameExpires",
    outputs: [{ name: "", internalType: "uint256", type: "uint256" }],
    stateMutability: "view",
  },
  {
    constant: true,
    payable: false,
    type: "function",
    inputs: [{ name: "tokenId", internalType: "uint256", type: "uint256" }],
    name: "ownerOf",
    outputs: [{ name: "", internalType: "address", type: "address" }],
    stateMutability: "view",
  },
] as const;

/**
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x57f1887a8BF19b14fC0dF6Fd9B2acc9Af147eA85)
 */
export const ethRegistrarAddress = {
  1: "0x57f1887a8BF19b14fC0dF6Fd9B2acc9Af147eA85",
} as const;

/**
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x57f1887a8BF19b14fC0dF6Fd9B2acc9Af147eA85)
 */
export const ethRegistrarConfig = {
  address: ethRegistrarAddress,
  abi: ethRegistrarAbi,
} as const;

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// React
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link ensNameWrapperAbi}__
 *
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0xD4416b13d2b3a9aBae7AcD5D6C2BbDBE25686401)
 */
export const useReadEnsNameWrapper = /*#__PURE__*/ createUseReadContract({
  abi: ensNameWrapperAbi,
  address: ensNameWrapperAddress,
});

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link ensNameWrapperAbi}__ and `functionName` set to `"ownerOf"`
 *
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0xD4416b13d2b3a9aBae7AcD5D6C2BbDBE25686401)
 */
export const useReadEnsNameWrapperOwnerOf = /*#__PURE__*/ createUseReadContract(
  {
    abi: ensNameWrapperAbi,
    address: ensNameWrapperAddress,
    functionName: "ownerOf",
  },
);

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link ensRegistryAbi}__
 *
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e)
 */
export const useReadEnsRegistry = /*#__PURE__*/ createUseReadContract({
  abi: ensRegistryAbi,
  address: ensRegistryAddress,
});

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link ensRegistryAbi}__ and `functionName` set to `"owner"`
 *
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x00000000000C2E074eC69A0dFb2997BA6C7d2e1e)
 */
export const useReadEnsRegistryOwner = /*#__PURE__*/ createUseReadContract({
  abi: ensRegistryAbi,
  address: ensRegistryAddress,
  functionName: "owner",
});

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link ensV2EthRegistryAbi}__
 *
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0xf60aba43e1f7f3dab1186ff03b561401c9df85e2)
 */
export const useReadEnsV2EthRegistry = /*#__PURE__*/ createUseReadContract({
  abi: ensV2EthRegistryAbi,
  address: ensV2EthRegistryAddress,
});

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link ensV2EthRegistryAbi}__ and `functionName` set to `"getState"`
 *
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0xf60aba43e1f7f3dab1186ff03b561401c9df85e2)
 */
export const useReadEnsV2EthRegistryGetState =
  /*#__PURE__*/ createUseReadContract({
    abi: ensV2EthRegistryAbi,
    address: ensV2EthRegistryAddress,
    functionName: "getState",
  });

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link ethPriceFeedAbi}__
 *
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419)
 */
export const useReadEthPriceFeed = /*#__PURE__*/ createUseReadContract({
  abi: ethPriceFeedAbi,
  address: ethPriceFeedAddress,
});

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link ethPriceFeedAbi}__ and `functionName` set to `"latestAnswer"`
 *
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x5f4eC3Df9cbd43714FE2740f5E3616155c5b8419)
 */
export const useReadEthPriceFeedLatestAnswer =
  /*#__PURE__*/ createUseReadContract({
    abi: ethPriceFeedAbi,
    address: ethPriceFeedAddress,
    functionName: "latestAnswer",
  });

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link ethRegistrarAbi}__
 *
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x57f1887a8BF19b14fC0dF6Fd9B2acc9Af147eA85)
 */
export const useReadEthRegistrar = /*#__PURE__*/ createUseReadContract({
  abi: ethRegistrarAbi,
  address: ethRegistrarAddress,
});

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link ethRegistrarAbi}__ and `functionName` set to `"nameExpires"`
 *
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x57f1887a8BF19b14fC0dF6Fd9B2acc9Af147eA85)
 */
export const useReadEthRegistrarNameExpires =
  /*#__PURE__*/ createUseReadContract({
    abi: ethRegistrarAbi,
    address: ethRegistrarAddress,
    functionName: "nameExpires",
  });

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link ethRegistrarAbi}__ and `functionName` set to `"ownerOf"`
 *
 * [__View Contract on Ethereum Etherscan__](https://etherscan.io/address/0x57f1887a8BF19b14fC0dF6Fd9B2acc9Af147eA85)
 */
export const useReadEthRegistrarOwnerOf = /*#__PURE__*/ createUseReadContract({
  abi: ethRegistrarAbi,
  address: ethRegistrarAddress,
  functionName: "ownerOf",
});
