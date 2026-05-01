type CatalogEntry = { httpStatus: number; message: string };

const CATALOG: Record<number, CatalogEntry> = {
  1: { httpStatus: 400, message: "Header Token is required" },
  2: { httpStatus: 401, message: "Token invalid" },
  3: { httpStatus: 401, message: "Token invalid or expired" },
  4: { httpStatus: 401, message: "Invalid owner account or password!" },
  5: { httpStatus: 400, message: "Groupaddress is invalid" },
  6: { httpStatus: 500, message: "System error" },
  7: { httpStatus: 404, message: "Order does not exist" },
  8: { httpStatus: 409, message: "Order status already exists on the system" },
  9: { httpStatus: 400, message: "Incorrect data: ORDER_SERVICE" },
  10: { httpStatus: 400, message: "Incorrect data: ORDER_PAYMENT" },
  11: { httpStatus: 400, message: "Incorrect data: PRODUCT_TYPE" },
  12: { httpStatus: 400, message: "Incorrect data: DELIVERY_DATE" },
  13: { httpStatus: 400, message: "Incorrect data: SENDER_PROVINCE" },
  14: { httpStatus: 400, message: "Incorrect data: SENDER_DISTRICT" },
  15: { httpStatus: 400, message: "Incorrect data: SENDER_WARD" },
  16: { httpStatus: 400, message: "Incorrect data: RECEIVER_PROVINCE" },
  17: { httpStatus: 400, message: "Incorrect data: RECEIVER_DISTRICT" },
  18: { httpStatus: 400, message: "Incorrect data: RECEIVER_WARD" },
  19: { httpStatus: 400, message: "Price does not apply to this itinerary!" },
  20: { httpStatus: 400, message: "Blocking create order, please check the configuration" },
  21: { httpStatus: 400, message: "Invalid [SENDER_WARD], Invalid [RECEIVER_WARD]" },
  22: { httpStatus: 400, message: "Invalid [SENDER_ADDRESS], Invalid [RECEIVER_ADDRESS]" },
  23: { httpStatus: 400, message: "Invalid [MONEY_COLLECTION]" },
  24: { httpStatus: 400, message: "Invalid [RECEIVER_WARD, RECEIVER_DISTRICT, RECEIVER_PROVINCE]" },
};

export class VtpError extends Error {
  public readonly httpStatus: number;
  public readonly catalogCode: number;

  constructor(catalogCode: number, overrideMessage?: string) {
    const entry = CATALOG[catalogCode];
    if (!entry) {
      super(overrideMessage || "Unknown error");
      this.httpStatus = 500;
      this.catalogCode = 6;
      return;
    }
    super(overrideMessage || entry.message);
    this.httpStatus = entry.httpStatus;
    this.catalogCode = catalogCode;
  }
}

export const vtpError = (code: number, overrideMessage?: string) =>
  new VtpError(code, overrideMessage);
