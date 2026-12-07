// Read-only ABIs used by Ethereum mainnet queries.

export const ethRegistrarAbi = [
  {
    constant: true,
    inputs: [
      {
        internalType: "uint256",
        name: "id",
        type: "uint256",
      },
    ],
    name: "nameExpires",
    outputs: [
      {
        internalType: "uint256",
        name: "",
        type: "uint256",
      },
    ],
    payable: false,
    stateMutability: "view",
    type: "function",
  },
  {
    constant: true,
    inputs: [
      {
        internalType: "uint256",
        name: "tokenId",
        type: "uint256",
      },
    ],
    name: "ownerOf",
    outputs: [
      {
        internalType: "address",
        name: "",
        type: "address",
      },
    ],
    payable: false,
    stateMutability: "view",
    type: "function",
  },
] as const;

export const ensNameWrapperAbi = [
  {
    inputs: [
      {
        internalType: "uint256",
        name: "id",
        type: "uint256",
      },
    ],
    name: "getData",
    outputs: [
      {
        internalType: "address",
        name: "owner",
        type: "address",
      },
      { name: "fuses", type: "uint32" },
      { name: "expiry", type: "uint64" },
    ],
    stateMutability: "view",
    type: "function",
  },
] as const;

export const ensV2EthRegistryAbi = [
  {
    type: "function",
    name: "getState",
    stateMutability: "view",
    inputs: [
      {
        name: "anyId",
        type: "uint256",
      },
    ],
    outputs: [
      {
        name: "state",
        type: "tuple",
        components: [
          {
            name: "status",
            type: "uint8",
          },
          {
            name: "expiry",
            type: "uint64",
          },
          {
            name: "latestOwner",
            type: "address",
          },
          {
            name: "tokenId",
            type: "uint256",
          },
          {
            name: "resource",
            type: "uint256",
          },
        ],
      },
    ],
  },
] as const;

export const ethPriceFeedAbi = [
  {
    inputs: [],
    name: "latestAnswer",
    outputs: [
      {
        internalType: "int256",
        name: "",
        type: "int256",
      },
    ],
    stateMutability: "view",
    type: "function",
  },
] as const;
