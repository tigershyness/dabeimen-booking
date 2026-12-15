import type { ClinicId, UnitId } from "./units";

export type Period = "am" | "pm";

/** 每週固定門診（範本）：臺南醫院護理師可以編輯 */
export type TemplateSession = {
  id: string;
  /** 1＝星期一 … 5＝星期五 */
  weekday: number;
  period: Period;
  dept: string;
  doctor: string;
  /** 這一診開放給診所約的時間，例如 ["10:00","10:30"]，每個時間一位病患 */
  times: string[];
};

/** 某天某一診的一個約診名額 */
export type Slot = {
  id: string;
  date: string;
  /** 約診時間 "10:00"（舊資料可能是名額序號 "1"） */
  time: string;
  period: Period;
  dept: string;
  doctor: string;
  closed: boolean;
  closedReason: string;
  /** template＝依每週範本自動產生；manual＝臺南醫院另外加的 */
  origin: "template" | "manual";
  /** 臺南醫院刪掉的範本時段（留著記號，自動產生時才不會又加回來） */
  deleted?: boolean;
};

/** 診所幫病患約走的時段 */
export type Claim = {
  id: string;
  slotId: string;
  unit: ClinicId;
  patient: string;
  note: string;
  status: "active" | "cancelled";
  createdAt: string;
  updatedAt: string;
};

/** 動態（像 LINE 一樣依時間排列） */
export type FeedEvent = {
  id: string;
  at: string;
  unit: UnitId;
  kind: "claim" | "cancel" | "close" | "open" | "add";
  text: string;
};

export type DB = { template: TemplateSession[]; slots: Slot[]; claims: Claim[]; events: FeedEvent[]; syncedTo?: string; /** 資料格式版本：3＝每個時段是固定時間 */ v?: number };
