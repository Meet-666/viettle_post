import { mkdirSync, readFileSync, writeFileSync, existsSync } from "fs";
import path from "path";

export type OrderPayment = 1 | 2 | 3;
export type ProductType = "TH" | "HH";

export type StoredOrderPayload = {
  ORDER_NUMBER?: string;
  CHECK_UNIQUE?: boolean;
  ORDER_TYPE?: number;
  TYPE?: number;
  GROUPADDRESS_ID?: number;
  CUS_ID?: number;
  DELIVERY_DATE?: string;
  PRODUCT_NAME?: string;
  PRODUCT_TYPE: ProductType;
  ORDER_PAYMENT: OrderPayment;
  MONEY_COLLECTION?: number;
  PRODUCT_PRICE?: number;
  EXTRA_MONEY?: number;
  PRODUCT_QUANTITY?: number;
  PRODUCT_WEIGHT: number;
  PRODUCT_LENGTH?: number;
  PRODUCT_WIDTH?: number;
  PRODUCT_HEIGHT?: number;
  LIST_ITEM?: Array<{ PRODUCT_NAME: string; PRODUCT_QUANTITY: number; PRODUCT_WEIGHT: number; PRODUCT_PRICE: number }>;
  PRODUCT_DETAIL?: Array<{ PRODUCT_NAME: string; PRODUCT_QUANTITY: number; PRODUCT_WEIGHT: number; PRODUCT_PRICE: number }>;
  ORDER_SERVICE: string;
  ORDER_SERVICE_ADD?: string | null;
  ORDER_VOUCHER?: string;
  ORDER_NOTE?: string;
  SENDER_FULLNAME: string;
  SENDER_PHONE: string;
  SENDER_ADDRESS: string;
  SENDER_PROVINCE?: number;
  SENDER_DISTRICT?: number | null;
  SENDER_WARD?: number;
  RECEIVER_FULLNAME: string;
  RECEIVER_PHONE: string;
  RECEIVER_ADDRESS: string;
  RECEIVER_PROVINCE?: number;
  RECEIVER_DISTRICT?: number | null;
  RECEIVER_WARD?: number;
  ENABLE_SORT_CODE?: boolean;
};

export type StatusHistoryEntry = {
  code: number;
  at: string;
  note: string;
  reasonCode?: string;
};

export type MockOrder = {
  vtpOrderNumber: string;
  partnerReference: string | null;
  status: number;
  statusHistory: StatusHistoryEntry[];
  payload: StoredOrderPayload;
  resolvedReceiver?: { PROVINCE_ID: number; DISTRICT_ID: number; WARD_ID: number };
  createdAt: string;
  updatedAt?: string;
};

const DATA_DIR = path.resolve(process.cwd(), "src", "data");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");

const ensureFile = () => {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(ORDERS_FILE)) writeFileSync(ORDERS_FILE, "[]", "utf-8");
};

const readAll = (): MockOrder[] => {
  ensureFile();
  try {
    const raw = readFileSync(ORDERS_FILE, "utf-8");
    return JSON.parse(raw) as MockOrder[];
  } catch {
    return [];
  }
};

const writeAll = (orders: MockOrder[]) => {
  ensureFile();
  writeFileSync(ORDERS_FILE, JSON.stringify(orders, null, 2), "utf-8");
};

export const ordersStore = {
  list(): MockOrder[] {
    return readAll();
  },
  find(orderNumber: string): MockOrder | undefined {
    return readAll().find((o) => o.vtpOrderNumber === orderNumber);
  },
  findByPartnerReference(reference: string): MockOrder | undefined {
    return readAll().find((o) => o.partnerReference === reference);
  },
  insert(order: MockOrder): MockOrder {
    const all = readAll();
    all.push(order);
    writeAll(all);
    return order;
  },
  update(orderNumber: string, mutator: (order: MockOrder) => MockOrder): MockOrder | undefined {
    const all = readAll();
    const index = all.findIndex((o) => o.vtpOrderNumber === orderNumber);
    if (index === -1) return undefined;
    all[index] = mutator(all[index]);
    writeAll(all);
    return all[index];
  },
  remove(orderNumber: string): boolean {
    const all = readAll();
    const index = all.findIndex((o) => o.vtpOrderNumber === orderNumber);
    if (index === -1) return false;
    all.splice(index, 1);
    writeAll(all);
    return true;
  },
  appendStatus(orderNumber: string, entry: StatusHistoryEntry): MockOrder | undefined {
    return ordersStore.update(orderNumber, (o) => ({
      ...o,
      status: entry.code,
      statusHistory: [...o.statusHistory, entry],
      updatedAt: new Date().toISOString(),
    }));
  },

  /** Inbound VTP webhook: skip duplicate (code + ORDER_STATUSDATE string). */
  applyInboundWebhookUpdate(
    vtpOrderNumber: string,
    entry: StatusHistoryEntry,
  ): MockOrder | undefined {
    const existing = ordersStore.find(vtpOrderNumber);
    if (!existing) return undefined;
    const duplicate = existing.statusHistory.some(
      (e) => e.code === entry.code && e.at === entry.at,
    );
    if (duplicate) return existing;
    return ordersStore.appendStatus(vtpOrderNumber, entry);
  },
};
