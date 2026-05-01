import { mkdirSync, readFileSync, writeFileSync, existsSync } from "fs";
import path from "path";
import { ordersStore } from "../store/orders.store";
import { mapVtpOrderStatus } from "./vtpStatusMapping";

export type InboundWebhookBody = {
  DATA?: Record<string, unknown>;
  TOKEN?: string;
};

/** Phase 3-style row (JSON file substitute for `webhook_logs` table). */
export type JourneyLogEntry = {
  id: number;
  received_at: string;
  order_number: string;
  order_reference: string;
  order_status: number;
  status_name?: string;
  status_date: string;
  location?: string;
  note?: string;
  money_collection?: number | null;
  money_total?: number | null;
  employee_name?: string;
  employee_phone?: string;
  is_returning?: boolean;
  reason_code?: string | null;
  pod_images?: unknown[];
  /** Same shape as request minus secrets (`TOKEN` stripped). */
  raw_payload: Record<string, unknown>;
  is_duplicate: boolean;
  internal_status_label?: string;
  internal_status_final?: boolean;
};

const DATA_DIR = path.resolve(process.cwd(), "src", "data");
const JOURNEYS_FILE = path.join(DATA_DIR, "orderJourneys.json");

const ensureJourneysFile = () => {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(JOURNEYS_FILE)) writeFileSync(JOURNEYS_FILE, "[]", "utf-8");
};

const readJourneysRaw = (): unknown[] => {
  ensureJourneysFile();
  try {
    const parsed = JSON.parse(readFileSync(JOURNEYS_FILE, "utf-8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeJourneysRaw = (rows: unknown[]) => {
  ensureJourneysFile();
  writeFileSync(JOURNEYS_FILE, JSON.stringify(rows, null, 2), "utf-8");
};

const nextId = (rows: unknown[]): number => {
  let max = 0;
  for (const raw of rows) {
    if (typeof raw !== "object" || raw === null) continue;
    const id = (raw as { id?: unknown }).id;
    if (typeof id === "number" && Number.isFinite(id)) max = Math.max(max, id);
  }
  return max + 1;
};

/** Supports legacy rows keyed as ORDER_NUMBER / ORDER_STATUSDATE / ORDER_STATUS. */
const journeyHasTriple = (
  rows: unknown[],
  order_number: string,
  order_status: number,
  status_date: string,
): boolean => {
  const sd = status_date.trim();
  return rows.some((raw) => {
    if (typeof raw !== "object" || raw === null) return false;
    const j = raw as Record<string, unknown>;
    const on = String(j.order_number ?? j.ORDER_NUMBER ?? "");
    const os = Number(j.order_status ?? j.ORDER_STATUS ?? NaN);
    const rowSd = String(j.status_date ?? j.ORDER_STATUSDATE ?? "").trim();
    return on === order_number && os === order_status && rowSd === sd;
  });
};

const sanitizeRawPayload = (body: InboundWebhookBody): Record<string, unknown> => ({
  DATA: body.DATA ?? null,
});

const resolveIdentifiers = (
  data: Record<string, unknown>,
): { orderNumber: string; orderReference: string } | null => {
  const on = data.ORDER_NUMBER;
  if (typeof on !== "string" && typeof on !== "number") return null;
  const ORDER_NUMBER = String(on);
  const ref = data.ORDER_REFERENCE;
  const ORDER_REFERENCE =
    typeof ref === "string" || typeof ref === "number" ? String(ref) : ORDER_NUMBER;
  return { orderNumber: ORDER_NUMBER, orderReference: ORDER_REFERENCE };
};

const coerceFiniteNumber = (value: unknown): number | null => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
};

const coerceBool = (value: unknown): boolean | undefined => {
  if (typeof value === "boolean") return value;
  return undefined;
};

const extractPodImages = (data: Record<string, unknown>): unknown[] | undefined => {
  const pod = data.POD;
  if (!pod || typeof pod !== "object") return undefined;
  const images = (pod as { IMAGES?: unknown }).IMAGES;
  return Array.isArray(images) ? images : undefined;
};

const pickLocation = (data: Record<string, unknown>): string | undefined => {
  const loc = data.LOCATION_CURRENTLY ?? data.LOCALION_CURRENTLY;
  return typeof loc === "string" ? loc : undefined;
};

const coerceReasonCode = (value: unknown): string | null => {
  if (value === null || value === undefined || value === "") return null;
  return String(value);
};

export async function persistInboundWebhook(body: InboundWebhookBody): Promise<void> {
  const data = body.DATA;
  if (!data || typeof data !== "object") return;

  const ids = resolveIdentifiers(data as Record<string, unknown>);
  if (!ids) return;

  const status_date =
    typeof data.ORDER_STATUSDATE === "string" ? data.ORDER_STATUSDATE.trim() : "";
  const rawStatus = data.ORDER_STATUS;
  const order_status =
    typeof rawStatus === "number"
      ? rawStatus
      : typeof rawStatus === "string"
        ? Number(rawStatus)
        : NaN;

  if (!status_date || !Number.isFinite(order_status)) return;

  const status_name = typeof data.STATUS_NAME === "string" ? data.STATUS_NAME : undefined;
  const NOTE = typeof data.NOTE === "string" ? data.NOTE : "";
  const note = NOTE || status_name || "";

  const mapped = mapVtpOrderStatus(order_status, status_name);

  const rows = readJourneysRaw();
  const is_duplicate = journeyHasTriple(rows, ids.orderNumber, order_status, status_date);

  const entry: JourneyLogEntry = {
    id: nextId(rows),
    received_at: new Date().toISOString(),
    order_number: ids.orderNumber,
    order_reference: ids.orderReference,
    order_status,
    status_name,
    status_date,
    location: pickLocation(data as Record<string, unknown>),
    note: NOTE || undefined,
    money_collection: coerceFiniteNumber(data.MONEY_COLLECTION),
    money_total: coerceFiniteNumber(data.MONEY_TOTAL),
    employee_name:
      typeof data.EMPLOYEE_NAME === "string" ? data.EMPLOYEE_NAME : undefined,
    employee_phone:
      typeof data.EMPLOYEE_PHONE === "string" ? data.EMPLOYEE_PHONE : undefined,
    is_returning: coerceBool(data.IS_RETURNING),
    reason_code: coerceReasonCode(data.REASON_CODE),
    pod_images: extractPodImages(data as Record<string, unknown>),
    raw_payload: sanitizeRawPayload(body),
    is_duplicate,
    internal_status_label: mapped.internalLabel,
    internal_status_final: mapped.isFinal,
  };

  rows.push(entry);
  writeJourneysRaw(rows);

  if (is_duplicate) return;

  let order = ordersStore.find(ids.orderNumber);
  if (!order) order = ordersStore.findByPartnerReference(ids.orderReference);
  if (!order) return;

  ordersStore.applyInboundWebhookUpdate(order.vtpOrderNumber, {
    code: order_status,
    at: status_date,
    note,
    reasonCode: coerceReasonCode(data.REASON_CODE) ?? undefined,
  });
}
