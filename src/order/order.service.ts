import { readFile, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";

type CalculateChargesRequest = {
  PRODUCT_WEIGHT: number;
  PRODUCT_PRICE?: number;
  MONEY_COLLECTION?: number;
  ORDER_SERVICE: string;
  ORDER_SERVICE_ADD?: string;
  SENDER_ADDRESS: string;
  RECEIVER_ADDRESS: string;
  PRODUCT_LENGTH?: number;
  PRODUCT_WIDTH?: number;
  PRODUCT_HEIGHT?: number;
  PRODUCT_TYPE: "TH" | "HH";
  NATIONAL_TYPE: 0 | 1;
};

const VIETTEL_PRICE_URL = "https://partnerdev.viettelpost.vn/v2/order/getPriceNlp";
const ORDERS_FILE_PATH = path.resolve(process.cwd(), "src/data/orders.json");
const getViettelToken = () => process.env.VIETTEL_TOKEN;
const PRINT_CODES_FILE_PATH = path.resolve(process.cwd(), "src/data/printCodes.json");

type PrintingCodeRequest = {
  EXPIRY_TIME: number;
  ORDER_ARRAY: string[];
  LABEL_TYPE?: "A5" | "A6" | "A6_1" | "A7" | "A7_1";
  SHOW_POSTAGE?: 0 | 1;
  ENV?: "dev" | "prod";
};

type CreateOrderRequest = {
  ORDER_NUMBER?: string;
  SENDER_FULLNAME: string;
  SENDER_PHONE: string;
  SENDER_ADDRESS: string;
  RECEIVER_FULLNAME: string;
  RECEIVER_PHONE: string;
  RECEIVER_ADDRESS: string;
  PRODUCT_NAME?: string;
  PRODUCT_QUANTITY?: number;
  PRODUCT_PRICE?: number;
  PRODUCT_WEIGHT?: number;
  PRODUCT_LENGTH?: number;
  PRODUCT_WIDTH?: number;
  PRODUCT_HEIGHT?: number;
  ORDER_PAYMENT: 1 | 2 | 3 | 4;
  ORDER_SERVICE: string;
  ORDER_SERVICE_ADD?: string | null;
  PRODUCT_TYPE?: "TH" | "HH";
  ORDER_NOTE?: string;
  MONEY_COLLECTION?: number;
  PRODUCT_DETAIL?: Array<{
    PRODUCT_NAME?: string;
    PRODUCT_QUANTITY?: number;
    PRODUCT_PRICE?: number;
    PRODUCT_WEIGHT?: number;
  }>;
  CHECK_UNIQUE?: boolean;
  EXTRA_MONEY?: number;
  RETURN_ADDRESS?: {
    REQUIRED?: boolean;
    FULLADDRESS?: string;
    PROVINCE_ID?: number;
    DISTRICT_ID?: number;
    WARDS_ID?: number;
  };
  ENABLE_SORT_CODE?: boolean;
  VERIFICATION_CODE?: {
    TYPE?: "BIRTH_YEAR" | "ID_CARD_SUFFIX";
    VALUE?: string;
  };
};

type StoredOrder = CreateOrderRequest & {
  ORDER_NUMBER: string;
  CREATED_AT: string;
  UPDATED_AT?: string;
};

const getMissingRequiredFields = (payload: Partial<CalculateChargesRequest>) => {
  const requiredFields: Array<keyof CalculateChargesRequest> = [
    "SENDER_ADDRESS",
    "RECEIVER_ADDRESS",
    "PRODUCT_TYPE",
    "PRODUCT_WEIGHT",
    "NATIONAL_TYPE",
    "ORDER_SERVICE",
  ];

  return requiredFields.filter((field) => {
    const value = payload[field];
    return value === undefined || value === null || value === "";
  });
};

const getMissingCreateOrderFields = (payload: Partial<CreateOrderRequest>) => {
  const requiredFields: Array<keyof CreateOrderRequest> = [
    "SENDER_FULLNAME",
    "SENDER_PHONE",
    "SENDER_ADDRESS",
    "RECEIVER_FULLNAME",
    "RECEIVER_PHONE",
    "RECEIVER_ADDRESS",
    "ORDER_PAYMENT",
    "ORDER_SERVICE",
  ];

  return requiredFields.filter((field) => {
    const value = payload[field];
    return value === undefined || value === null || value === "";
  });
};

const buildOrderResponseData = (order: StoredOrder) => ({
  ORDER_NUMBER: order.ORDER_NUMBER,
  MONEY_COLLECTION: order.MONEY_COLLECTION ?? 0,
  EXCHANGE_WEIGHT: order.PRODUCT_WEIGHT ?? 50,
  MONEY_TOTAL: 16500,
  MONEY_TOTAL_FEE: 15000,
  MONEY_FEE: 0,
  MONEY_COLLECTION_FEE: 0,
  MONEY_OTHER_FEE: 0,
  MONEY_VAS: 0,
  MONEY_VAT: 1500,
  KPI_HT: 48,
  RECEIVER_PROVINCE: 0,
  RECEIVER_DISTRICT: 0,
  RECEIVER_WARD: 0,
  SORT_CODE: "LOCAL-MOCK-SORT-CODE",
});

const buildPrintLinks = (code: string, showPostage: 0 | 1, env: "dev" | "prod") => {
  const domain =
    env === "dev"
      ? "https://dev-release-print.viettelpost.vn"
      : "https://digitalize.viettelpost.vn";

  return {
    A5: `${domain}/DigitalizePrint/report.do?type=1&bill=$${code}=&showPostage=${showPostage}`,
    A6: `${domain}/DigitalizePrint/report.do?type=2&bill=$${code}=&showPostage=${showPostage}`,
    A6_1: `${domain}/DigitalizePrint/report.do?type=a6_1&bill=$${code}=&showPostage=${showPostage}`,
    A7: `${domain}/DigitalizePrint/report.do?type=100&bill=$${code}=&showPostage=${showPostage}`,
    A7_1: `${domain}/DigitalizePrint/report.do?type=1001&bill=$${code}=&showPostage=${showPostage}`,
  };
};

const calculateCharges = async (
  payload: Partial<CalculateChargesRequest>,
) => {
  const token = getViettelToken();
  if (!token) {
    return {
      ok: false as const,
      statusCode: 500,
      body: {
        status: 500,
        error: true,
        message: "Server Viettel token is not configured",
      },
    };
  }

  const missingFields = getMissingRequiredFields(payload);
  if (missingFields.length > 0) {
    return {
      ok: false as const,
      statusCode: 400,
      body: {
        status: 400,
        error: true,
        message: `Missing required fields: ${missingFields.join(", ")}`,
      },
    };
  }

  const response = await fetch(VIETTEL_PRICE_URL, {
    method: "POST",
    headers: {
      Token: token,
      "Content-Type": "application/json;charset=UTF-8",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  return {
    ok: response.ok as boolean,
    statusCode: response.status,
    body: data,
  };
};

const createOrder = async (payload: Partial<CreateOrderRequest>) => {
  const missingFields = getMissingCreateOrderFields(payload);
  if (missingFields.length > 0) {
    return {
      ok: false as const,
      statusCode: 400,
      body: {
        status: 400,
        error: true,
        message: `Missing required fields: ${missingFields.join(", ")}`,
      },
    };
  }

  const existingOrdersRaw = await readFile(ORDERS_FILE_PATH, "utf-8");
  const existingOrders = JSON.parse(existingOrdersRaw) as StoredOrder[];

  const generatedOrderNumber = payload.ORDER_NUMBER
    ? String(payload.ORDER_NUMBER)
    : `${Date.now()}${Math.floor(Math.random() * 1000)}`;

  const duplicateIndex = existingOrders.findIndex(
    (order) => String(order.ORDER_NUMBER) === generatedOrderNumber,
  );
  if (duplicateIndex !== -1) {
    return {
      ok: false as const,
      statusCode: 409,
      body: {
        status: 409,
        error: true,
        message: "ORDER_NUMBER already exists",
        data: null,
      },
    };
  }

  const orderToSave: StoredOrder = {
    ...payload,
    ORDER_NUMBER: generatedOrderNumber,
    PRODUCT_QUANTITY: payload.PRODUCT_QUANTITY ?? 1,
    PRODUCT_WEIGHT: payload.PRODUCT_WEIGHT ?? 50,
    CREATED_AT: new Date().toISOString(),
  } as StoredOrder;

  existingOrders.push(orderToSave);
  await writeFile(ORDERS_FILE_PATH, JSON.stringify(existingOrders, null, 2), "utf-8");

  return {
    ok: true as const,
    statusCode: 200,
    body: {
      status: 200,
      error: false,
      message: "OK",
      data: buildOrderResponseData(orderToSave),
    },
  };
};

const updateOrder = async (payload: Partial<CreateOrderRequest>) => {
  if (!payload.ORDER_NUMBER) {
    return {
      ok: false as const,
      statusCode: 400,
      body: {
        status: 400,
        error: true,
        message: "Missing required fields: ORDER_NUMBER",
      },
    };
  }

  const orderNumber = String(payload.ORDER_NUMBER);

  const missingFields = getMissingCreateOrderFields(payload);
  if (missingFields.length > 0) {
    return {
      ok: false as const,
      statusCode: 400,
      body: {
        status: 400,
        error: true,
        message: `Missing required fields: ${missingFields.join(", ")}`,
      },
    };
  }

  const existingOrdersRaw = await readFile(ORDERS_FILE_PATH, "utf-8");
  const existingOrders = JSON.parse(existingOrdersRaw) as StoredOrder[];
  const orderIndex = existingOrders.findIndex(
    (order) => String(order.ORDER_NUMBER) === orderNumber,
  );

  if (orderIndex === -1) {
    return {
      ok: false as const,
      statusCode: 404,
      body: {
        status: 404,
        error: true,
        message: "Order not found",
        data: null,
      },
    };
  }

  const updatedOrder: StoredOrder = {
    ...existingOrders[orderIndex],
    ...payload,
    ORDER_NUMBER: orderNumber,
    PRODUCT_QUANTITY: payload.PRODUCT_QUANTITY ?? 1,
    PRODUCT_WEIGHT: payload.PRODUCT_WEIGHT ?? 50,
    UPDATED_AT: new Date().toISOString(),
  } as StoredOrder;

  existingOrders[orderIndex] = updatedOrder;
  await writeFile(ORDERS_FILE_PATH, JSON.stringify(existingOrders, null, 2), "utf-8");

  return {
    ok: true as const,
    statusCode: 200,
    body: {
      status: 200,
      error: false,
      message: "OK",
      data: buildOrderResponseData(updatedOrder),
    },
  };
};

export const orderService = {
  calculateCharges,
  createOrder,
  updateOrder,
  generatePrintingCode: async (payload: Partial<PrintingCodeRequest>) => {
    const expiryTime = payload.EXPIRY_TIME;
    const orderArray = payload.ORDER_ARRAY;

    if (!expiryTime || !orderArray || !Array.isArray(orderArray)) {
      return {
        ok: false as const,
        statusCode: 400,
        body: {
          status: 400,
          error: true,
          message: "Missing required fields: EXPIRY_TIME, ORDER_ARRAY",
          data: null,
        },
      };
    }

    if (orderArray.length === 0) {
      return {
        ok: false as const,
        statusCode: 400,
        body: {
          status: 400,
          error: true,
          message: "ORDER_ARRAY must not be empty",
          data: null,
        },
      };
    }

    if (orderArray.length > 100) {
      return {
        ok: false as const,
        statusCode: 400,
        body: {
          status: 400,
          error: true,
          message: "ORDER_ARRAY max length is 100",
          data: null,
        },
      };
    }

    const code = crypto.randomBytes(32).toString("base64");
    const showPostage = payload.SHOW_POSTAGE ?? 1;
    const env = payload.ENV ?? "dev";

    // best-effort persistence for later lookup/debug
    try {
      const raw = await readFile(PRINT_CODES_FILE_PATH, "utf-8");
      const existing = JSON.parse(raw) as Array<{
        code: string;
        expiryTime: number;
        orderArray: string[];
        createdAt: string;
      }>;
      existing.push({
        code,
        expiryTime,
        orderArray,
        createdAt: new Date().toISOString(),
      });
      await writeFile(PRINT_CODES_FILE_PATH, JSON.stringify(existing, null, 2), "utf-8");
    } catch {
      // ignore persistence errors (e.g. file not existing yet)
    }

    return {
      ok: true as const,
      statusCode: 200,
      body: {
        status: 200,
        error: false,
        message: code,
        data: {
          showPostage,
          env,
          links: buildPrintLinks(code, showPostage, env),
        },
      },
    };
  },
};
