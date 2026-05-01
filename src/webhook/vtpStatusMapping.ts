/** Maps VTP ORDER_STATUS codes for dashboards / downstream jobs (Phase 5 checklist). */

export type MappedVtpStatus = {
  internalLabel: string;
  isFinal: boolean;
};

const FINAL_CODES = new Set([101, 107, 201, 501, 503, 504]);

const LABELS: Partial<Record<number, string>> = {
  101: "Cancelled (VTP cancels pickup)",
  107: "Cancelled (Partner requested)",
  200: "Picked Up",
  201: "Cancelled (VTP cancels order)",
  300: "In Transit (Outgoing)",
  400: "In Transit (Incoming)",
  500: "Out for Delivery",
  501: "Delivered Successfully",
  503: "Destroyed / Cancelled by customer",
  504: "Returned to Sender",
  506: "Delivery Failed",
  507: "At Post Office for Pickup",
};

export function mapVtpOrderStatus(code: number, statusName?: string): MappedVtpStatus {
  const internalLabel = LABELS[code] ?? statusName ?? `VTP_${code}`;
  return {
    internalLabel,
    isFinal: FINAL_CODES.has(code),
  };
}
