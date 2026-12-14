/** 三個單位：臺南醫院負責排時段；兩家診所幫病患約走時段 */
export const UNIT_IDS = ["ncv", "gng", "geg"] as const;
export type UnitId = (typeof UNIT_IDS)[number];
export type ClinicId = Exclude<UnitId, "ncv">;

export const UNITS: Record<UnitId, { name: string; short: string; color: string; env: string }> = {
  ncv: { name: "衛生福利部臺南醫院", short: "臺南醫院", color: "#2f6690", env: "NCV_PASSWORD" },
  gng: { name: "大北門讚診所", short: "大北門", color: "#79614d", env: "GNG_PASSWORD" },
  geg: { name: "大東門讚診所", short: "大東門", color: "#0d6e69", env: "GEG_PASSWORD" },
};

export const isUnitId = (v: unknown): v is UnitId => typeof v === "string" && (UNIT_IDS as readonly string[]).includes(v);
export const isClinic = (u: UnitId): u is ClinicId => u !== "ncv";
