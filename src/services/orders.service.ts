import { ordersStore, MockOrder, StoredOrderPayload } from "../store/orders.store";
import { vtpError } from "../utils/errors";
import { generateOrderNumber } from "../utils/orderNumber";
import { calculatePrice, validateProductType, findService } from "./pricing.service";
import { resolveAddress } from "../utils/nlp";
import { statusSimulator } from "../webhook/statusSimulator";
import provincesV2 from "../data/provinces.v2.json";
import districtsV2 from "../data/districts.v2.json";
import wardsV2 from "../data/wards.v2.json";
import { formatVtpDate } from "../utils/dates";

const ALLOWED_PAYMENTS = new Set([1, 2, 3]);

const requireString = (value: unknown, code: number) => {
  if (value === undefined || value === null || value === "") throw vtpError(code);
};

const validatePayment = (value: unknown) => {
  const n = Number(value);
  if (!ALLOWED_PAYMENTS.has(n)) throw vtpError(10);
  return n as 1 | 2 | 3;
};

const validateOrderService = (value: unknown) => {
  if (!value || typeof value !== "string") throw vtpError(9);
  if (!findService(value)) throw vtpError(9);
};

const validateMoneyCollection = (value: unknown, payment: number) => {
  if (value === undefined || value === null) return 0;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 20_000_000) throw vtpError(23);
  if (payment === 3 && n <= 0) throw vtpError(23);
  return n;
};

const validateProvinceDistrictWard = (
  province: unknown,
  district: unknown,
  ward: unknown,
  prefix: "SENDER" | "RECEIVER",
) => {
  const p = Number(province);
  if (!Number.isFinite(p)) throw vtpError(prefix === "SENDER" ? 13 : 16);
  const provinceRow = provincesV2.find((row) => row.PROVINCE_ID === p);
  if (!provinceRow) throw vtpError(prefix === "SENDER" ? 13 : 16);

  if (district !== null && district !== undefined && district !== "") {
    const d = Number(district);
    if (!Number.isFinite(d)) throw vtpError(prefix === "SENDER" ? 14 : 17);
    const districtRow = districtsV2.find((row) => row.DISTRICT_ID === d);
    if (!districtRow) throw vtpError(prefix === "SENDER" ? 14 : 17);
    if (districtRow.PROVINCE_ID !== p) throw vtpError(24);
  }

  const w = Number(ward);
  if (!Number.isFinite(w)) throw vtpError(prefix === "SENDER" ? 15 : 18);
  const wardRow = wardsV2.find((row) => row.WARDS_ID === w);
  if (!wardRow) throw vtpError(prefix === "SENDER" ? 15 : 18);
};

const validateGroupAddress = (value: unknown) => {
  if (value === undefined || value === null) return;
  const n = Number(value);
  if (n === 0) return;
  if (!Number.isFinite(n) || n < 0) throw vtpError(5);
};

const buildOrderResponseData = (
  order: MockOrder,
  resolvedReceiver: { PROVINCE_ID: number; DISTRICT_ID: number; WARD_ID: number },
) => {
  const breakdown = calculatePrice(order.payload.ORDER_SERVICE);
  const data: Record<string, unknown> = {
    ORDER_NUMBER: order.vtpOrderNumber,
    MONEY_COLLECTION: order.payload.MONEY_COLLECTION ?? 0,
    EXCHANGE_WEIGHT: order.payload.PRODUCT_WEIGHT ?? 0,
    MONEY_TOTAL: breakdown.MONEY_TOTAL,
    MONEY_TOTAL_FEE: breakdown.MONEY_TOTAL_FEE,
    MONEY_FEE: breakdown.MONEY_FEE,
    MONEY_COLLECTION_FEE: breakdown.MONEY_COLLECTION_FEE,
    MONEY_OTHER_FEE: breakdown.MONEY_OTHER_FEE,
    MONEY_VAS: breakdown.MONEY_VAS,
    MONEY_VAT: breakdown.MONEY_VAT,
    KPI_HT: breakdown.KPI_HT,
    RECEIVER_PROVINCE: resolvedReceiver.PROVINCE_ID,
    RECEIVER_DISTRICT: resolvedReceiver.DISTRICT_ID,
    RECEIVER_WARD: resolvedReceiver.WARD_ID,
  };

  if (order.payload.ENABLE_SORT_CODE === true) {
    data.SORT_CODE = "HNI-CẦU GIẤY-NAT";
  }

  return data;
};

const ensureUniqueOrderNumber = (
  orderNumber: string,
  checkUnique: boolean | undefined,
) => {
  if (!checkUnique) return;
  const existing = ordersStore.find(orderNumber) || ordersStore.findByPartnerReference(orderNumber);
  if (existing) {
    throw vtpError(20, "ORDER_NUMBER already exists");
  }
};

export const createOrderById = (rawBody: Record<string, unknown>) => {
  const body = rawBody as Partial<StoredOrderPayload> & Record<string, unknown>;

  requireString(body.SENDER_FULLNAME, 13);
  requireString(body.SENDER_PHONE, 13);
  requireString(body.SENDER_ADDRESS, 13);
  requireString(body.RECEIVER_FULLNAME, 16);
  requireString(body.RECEIVER_PHONE, 16);
  requireString(body.RECEIVER_ADDRESS, 16);
  validateProductType(body.PRODUCT_TYPE);
  const payment = validatePayment(body.ORDER_PAYMENT);
  validateOrderService(body.ORDER_SERVICE);
  validateMoneyCollection(body.MONEY_COLLECTION, payment);
  validateGroupAddress(body.GROUPADDRESS_ID);
  validateProvinceDistrictWard(body.SENDER_PROVINCE, body.SENDER_DISTRICT, body.SENDER_WARD, "SENDER");
  validateProvinceDistrictWard(body.RECEIVER_PROVINCE, body.RECEIVER_DISTRICT, body.RECEIVER_WARD, "RECEIVER");

  const partnerReference = body.ORDER_NUMBER ? String(body.ORDER_NUMBER) : null;
  if (partnerReference) ensureUniqueOrderNumber(partnerReference, body.CHECK_UNIQUE);

  const vtpOrderNumber = generateOrderNumber();
  const order: MockOrder = {
    vtpOrderNumber,
    partnerReference,
    status: 103,
    statusHistory: [
      { code: 103, at: formatVtpDate(), note: "Bưu cục cử đi nhận" },
    ],
    payload: body as StoredOrderPayload,
    resolvedReceiver: {
      PROVINCE_ID: Number(body.RECEIVER_PROVINCE),
      DISTRICT_ID: Number(body.RECEIVER_DISTRICT ?? 0),
      WARD_ID: Number(body.RECEIVER_WARD),
    },
    createdAt: new Date().toISOString(),
  };

  ordersStore.insert(order);
  statusSimulator.start(vtpOrderNumber);

  return buildOrderResponseData(order, order.resolvedReceiver!);
};

export const createOrderByNlp = (rawBody: Record<string, unknown>) => {
  const body = rawBody as Partial<StoredOrderPayload> & Record<string, unknown>;

  requireString(body.SENDER_FULLNAME, 13);
  requireString(body.SENDER_PHONE, 13);
  requireString(body.SENDER_ADDRESS, 22);
  requireString(body.RECEIVER_FULLNAME, 16);
  requireString(body.RECEIVER_PHONE, 16);
  requireString(body.RECEIVER_ADDRESS, 22);
  validateProductType(body.PRODUCT_TYPE);
  const payment = validatePayment(body.ORDER_PAYMENT);
  validateOrderService(body.ORDER_SERVICE);
  validateMoneyCollection(body.MONEY_COLLECTION, payment);

  const sender = resolveAddress(body.SENDER_ADDRESS as string);
  const receiver = resolveAddress(body.RECEIVER_ADDRESS as string);

  const partnerReference = body.ORDER_NUMBER ? String(body.ORDER_NUMBER) : null;
  if (partnerReference) ensureUniqueOrderNumber(partnerReference, body.CHECK_UNIQUE);

  const vtpOrderNumber = generateOrderNumber();
  const order: MockOrder = {
    vtpOrderNumber,
    partnerReference,
    status: 103,
    statusHistory: [
      { code: 103, at: formatVtpDate(), note: "Bưu cục cử đi nhận" },
    ],
    payload: {
      ...(body as StoredOrderPayload),
      SENDER_PROVINCE: sender.PROVINCE_ID,
      SENDER_WARD: sender.WARD_ID,
      RECEIVER_PROVINCE: receiver.PROVINCE_ID,
      RECEIVER_WARD: receiver.WARD_ID,
    },
    resolvedReceiver: {
      PROVINCE_ID: receiver.PROVINCE_ID,
      DISTRICT_ID: receiver.DISTRICT_ID,
      WARD_ID: receiver.WARD_ID,
    },
    createdAt: new Date().toISOString(),
  };

  ordersStore.insert(order);
  statusSimulator.start(vtpOrderNumber);

  return buildOrderResponseData(order, order.resolvedReceiver!);
};

export const editOrder = (rawBody: Record<string, unknown>) => {
  const orderNumber = rawBody.ORDER_NUMBER ? String(rawBody.ORDER_NUMBER) : "";
  if (!orderNumber) throw vtpError(7);
  const existing =
    ordersStore.find(orderNumber) || ordersStore.findByPartnerReference(orderNumber);
  if (!existing) throw vtpError(7);

  if (existing.status >= 200) {
    throw vtpError(20, "Order can only be edited while ORDER_STATUS < 200");
  }

  const body = rawBody as Partial<StoredOrderPayload>;
  validateProductType(body.PRODUCT_TYPE);
  const payment = validatePayment(body.ORDER_PAYMENT);
  validateOrderService(body.ORDER_SERVICE);
  validateMoneyCollection(body.MONEY_COLLECTION, payment);

  const merged: MockOrder = {
    ...existing,
    payload: { ...existing.payload, ...(body as StoredOrderPayload) },
    updatedAt: new Date().toISOString(),
  };

  ordersStore.update(existing.vtpOrderNumber, () => merged);

  return buildOrderResponseData(merged, merged.resolvedReceiver!);
};
