import type { Slot } from "./schedule";

/** 一診：某天、某時段、某位醫師 */
export type Session = {
  id: string;
  date: string;
  slot: Slot;
  doctor: string;
  /** 特別時間，例如 "15:00~17:00"；空字串＝預設時間 */
  hours: string;
  /** 開放網路掛號的名額 */
  capacity: number;
  /** 暫停網路掛號（門診照常） */
  closed?: boolean;
};

export type VisitType = "first" | "return";
export type BookingStatus = "booked" | "arrived" | "cancelled";

export type Booking = {
  id: string;
  /** 給病人查詢、取消用的預約代碼 */
  code: string;
  sessionId: string;
  date: string;
  slot: Slot;
  doctor: string;
  /** 看診號碼 */
  number: number;
  name: string;
  phone: string;
  birthday: string;
  visitType: VisitType;
  note: string;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
};

/** 給病人看的時段（不含任何病人資料） */
export type PublicSession = {
  id: string;
  date: string;
  slot: Slot;
  doctor: string;
  hours: string;
  remaining: number;
  open: boolean;
};

export const VISIT_LABEL: Record<VisitType, string> = { first: "初診", return: "複診" };
export const STATUS_LABEL: Record<BookingStatus, string> = { booked: "已預約", arrived: "已報到", cancelled: "已取消" };
