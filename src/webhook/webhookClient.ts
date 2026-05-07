import { config } from "../config";
import statusNames from "../data/statusNames.json";
import reasonCodes from "../data/reasonCodes.json";
import { ordersStore, MockOrder } from "../store/orders.store";
import { formatVtpDate } from "../utils/dates";

const STATUS_NAMES = statusNames as Record<string, string>;
const REASON_CODES = reasonCodes as Record<string, string>;

const WEBHOOK_TIMEOUT_MS = 1000;

export type WebhookPayload = {
  DATA: Record<string, unknown>;
  TOKEN: string;
};

export type PushOptions = {
  note?: string;
  reasonCode?: string;
  isReturning?: boolean;
};

const buildDataBlock = (
  order: MockOrder,
  status: number,
  options: PushOptions,
  statusDate: string,
): Record<string, unknown> => {
  const statusName = STATUS_NAMES[String(status)] ?? "Unknown";
  const reasonName = options.reasonCode ? REASON_CODES[options.reasonCode] : undefined;
  const note = options.note ?? reasonName ?? statusName;
  const moneyTotal = 16500;
  const moneyTotalFee = 15000;
  const moneyVat = 1500;

  return {
    ORDER_NUMBER: order.vtpOrderNumber,
    ORDER_REFERENCE: order.partnerReference ?? order.vtpOrderNumber,
    ORDER_STATUSDATE: statusDate,
    ORDER_STATUS: status,
    STATUS_NAME: statusName,
    LOCATION_CURRENTLY: "HNI, GLM, Bưu cục Gia Lâm - HNI - Hà Nội",
    NOTE: note,
    MONEY_COLLECTION: order.payload.MONEY_COLLECTION ?? 0,
    MONEY_FEECOD: 0,
    MONEY_TOTALFEE: moneyTotalFee,
    MONEY_TOTAL: moneyTotal,
    MONEY_TOTALVAT: moneyVat,
    EXPECTED_DELIVERY: "Dịch vụ chưa quy định chỉ tiêu",
    PRODUCT_WEIGHT: order.payload.PRODUCT_WEIGHT ?? 0,
    ORDER_SERVICE: order.payload.ORDER_SERVICE,
    ORDER_SERVICE_ADD: order.payload.ORDER_SERVICE_ADD ?? null,
    ORDER_PAYMENT: order.payload.ORDER_PAYMENT,
    EXPECTED_DELIVERY_DATE: null,
    DETAIL: [{ CODE: "GNG", VALUE: 0 }],
    VOUCHER_VALUE: 0,
    MONEY_COLLECTION_ORIGIN: null,
    EMPLOYEE_NAME: "Phạm Minh Đức",
    EMPLOYEE_PHONE: "84967299927",
    IS_RETURNING: options.isReturning ?? false,
    POD: { IMAGES: [] },
    REASON_CODE: options.reasonCode ?? null,
    RECEIVER_FULLNAME: order.payload.RECEIVER_FULLNAME,
    ORDER_NOTE: order.payload.ORDER_NOTE ?? "",
    GROUPADDRESS_ID: order.payload.GROUPADDRESS_ID ?? null,
  };
};

const isDuplicate = (order: MockOrder, status: number, statusDate: string) =>
  order.statusHistory.some((entry) => entry.code === status && entry.at === statusDate);

const sendWebhook = async (payload: WebhookPayload) => {
  const target = config.adminWebhookUrl;
  console.log(
    `[webhook] sendWebhook called target=${target || "(none)"} order=${payload.DATA.ORDER_NUMBER} status=${payload.DATA.ORDER_STATUS}`,
  );
  if (!target) {
    console.log(
      `[webhook] (no ADMIN_WEBHOOK_URL) status=${payload.DATA.ORDER_STATUS} order=${payload.DATA.ORDER_NUMBER}`,
    );
    return { ok: true, skipped: true };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);

  try {
    const response = await fetch(target, {
      method: "POST",
      headers: { "Content-Type": "application/json;charset=UTF-8" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    console.log(
      `[webhook] POST ${target} -> ${response.status} order=${payload.DATA.ORDER_NUMBER} status=${payload.DATA.ORDER_STATUS}`,
    );
    return { ok: response.ok, status: response.status };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.warn(`[webhook] POST ${target} failed: ${message}`);
    return { ok: false, error: message };
  } finally {
    clearTimeout(timeout);
  }
};

export type PushStatusResult =
  | { ok: true; statusDate: string; duplicate?: false }
  | { ok: false; duplicate: true };

export const pushStatus = async (
  orderNumber: string,
  status: number,
  options: PushOptions = {},
): Promise<PushStatusResult> => {
  const order = ordersStore.find(orderNumber);
  if (!order) {
    return { ok: false, duplicate: true };
  }

  const statusDate = formatVtpDate();
  if (isDuplicate(order, status, statusDate)) {
    return { ok: false, duplicate: true };
  }

  ordersStore.appendStatus(orderNumber, {
    code: status,
    at: statusDate,
    note: options.note ?? STATUS_NAMES[String(status)] ?? "",
    reasonCode: options.reasonCode,
  });

  const data = buildDataBlock(order, status, options, statusDate);
  await sendWebhook({ DATA: data, TOKEN: config.webhookToken });

  return { ok: true, statusDate };
};

export const TERMINAL_STATUSES = new Set([101, 107, 201, 501, 503, 504]);

export const isTerminal = (status: number) => TERMINAL_STATUSES.has(status);
