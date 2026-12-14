// src/types/ensNames.ts

export interface NameRecord {
  readonly label: string;
  readonly namehash: string; // 通常为域名全称的节点哈希，如 namehash('alice.eth')
  readonly labelhash: string; // 该 label 对应的哈希值，如 keccak256(toUtf8Bytes('alice'))
  readonly length: number; // 域名长度，如 'alice.eth' 的长度为 5

  /**
   * 域名状态：
   * - Active: 正常使用中
   * - Grace: 宽限期
   * - Premium: 溢价期
   * - Released: 已被释放
   * - Available: 当前可注册，未确认历史注册时间
   * - Unknown: 状态未知 (网络错误或数据缺失)
   */
  status: "Active" | "Grace" | "Premium" | "Released" | "Available" | "Unknown";
  /** Latest RPC read failed; displayed facts may be from an earlier block. */
  stale?: boolean;
  /** Snapshot borrowed from another list while the current query is pending. */
  isPlaceholder?: boolean;
  /** Current registration eligibility, separate from lifecycle/history. */
  registrationEligibility: "eligible" | "ineligible" | "unknown";
  /** Protocol currently authoritative for this name. */
  protocol: "v1" | "v2" | "unknown";
  /** ENSv1 wrapper state; independent from protocol version. */
  v1WrapperState: "wrapped" | "unwrapped" | "unknown";
  /** ENSv2 ETH Registry state. RESERVED names still use ENSv1 continuity. */
  v2State: "registered" | "reserved" | "absent" | "unknown";
  /** Source used for the current record. */
  dataSource: "graph" | "rpc" | "local";
  /** Block shared by lifecycle and subsequent ownership reads. Decimal string. */
  blockNumber?: string;
  tokenId?: string; // Current ENSv2 Registry NFT
  wrapped: boolean;
  /** Current holder while active; confirmed holder at expiry during grace. */
  owner: string | null;
  ownerPrimaryName?: string;
  /** UI fallback while the current V1 snapshot is awaiting ownership. */
  previousOwnership?: {
    owner: string;
    blockNumber: string;
    v1WrapperState: "wrapped" | "unwrapped";
    primaryName?: string;
  };

  registeredTime: number;
  expiryTime: number;
  releaseTime: number;

  level: number;
  memo?: string;
}
