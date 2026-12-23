export type OrnamentType = "leaf" | "lantern" | "fruit" | "heart";
export type TreeThemeId =
  | "pop"
  | "calm"
  | "festive"
  | "grove-classic"
  | "sunset-pop"
  | "berry-electric";
export type TreeMode = "boxes" | "tiers";

export type TreePurpose =
  | "thank"
  | "creator"
  | "group"
  | "wedding"
  | "festive"
  | "graduation"
  | "other";

export interface GiftTier {
  id: string;
  tree_id: string;
  label: string;
  amount_kobo: number;
  ornament_type: OrnamentType;
  sort_order: number;
}

export interface PublicGift {
  id: string;
  tree_id: string;
  tier_id: string | null;
  giver_name: string;
  is_anonymous: boolean;
  message: string | null;
  ornament_type: OrnamentType;
  quantity: number;
  slot_index: number | null;
  is_hidden: boolean;
  created_at: string;
  amount_kobo?: number;
}

export interface OwnerGift extends PublicGift {
  amount_kobo: number;
  unit_amount_kobo: number;
  fee_kobo: number;
  charge_kobo: number;
  cover_fee: boolean;
  payment_ref: string;
  status: "pending" | "confirmed" | "failed";
}

export interface TreeRecord {
  id: string;
  owner_id: string;
  slug: string;
  title: string;
  purpose: TreePurpose;
  theme: TreeThemeId;
  mode: TreeMode;
  box_price_kobo: number;
  max_boxes_per_gift: number;
  goal_amount_kobo: number | null;
  is_amounts_public: boolean;
  include_wishes_on_share?: boolean;
  show_on_leaderboard?: boolean;
  is_active: boolean;
  is_frozen?: boolean;
  deleted_at?: string | null;
  created_at: string;
}

export interface PublicTreePayload {
  tree: TreeRecord;
  ownerDisplayName: string;
  tiers: GiftTier[];
  gifts: PublicGift[];
  totalRaisedKobo: number | null;
  giftCount: number;
  totalBoxes: number;
  isOwner: boolean;
}

export interface PayoutRecord {
  id: string;
  tree_id: string;
  owner_id: string;
  amount_kobo: number;
  bank_name: string;
  account_number: string;
  account_name: string;
  status: "pending" | "paid" | "rejected";
  transfer_ref: string | null;
  rejection_reason: string | null;
  created_at: string;
  paid_at: string | null;
}

export interface OwnerTreePayload {
  tree: TreeRecord;
  tiers: GiftTier[];
  gifts: OwnerGift[];
  payouts: PayoutRecord[];
  totalRaisedKobo: number;
  totalFeesKobo: number;
  availableBalanceKobo: number;
  totalBoxes: number;
}
