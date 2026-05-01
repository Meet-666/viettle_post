import { Router, NextFunction, Request, Response } from "express";
import { tokenMiddleware } from "../middlewares/token.middleware";
import { ok } from "../utils/envelope";
import { vtpError } from "../utils/errors";
import {
  buildServiceList,
  calculatePrice,
  validateProductType,
} from "../services/pricing.service";
import { resolveAddress } from "../utils/nlp";

const router = Router();

const requireFields = (body: Record<string, unknown>, fields: Array<{ key: string; code: number }>) => {
  for (const { key, code } of fields) {
    const value = body[key];
    if (value === undefined || value === null || value === "") {
      throw vtpError(code, `Missing required field: ${key}`);
    }
  }
};

const validateNationalType = (value: unknown, fieldName: string) => {
  if (value === undefined || value === null) {
    throw vtpError(11, `Missing required field: ${fieldName}`);
  }
  const n = Number(value);
  if (n !== 0 && n !== 1) {
    throw vtpError(11, `${fieldName} must be 0 (international) or 1 (domestic)`);
  }
  return n;
};

const handleGetPriceAll = (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    requireFields(body, [
      { key: "SENDER_PROVINCE", code: 13 },
      { key: "SENDER_DISTRICT", code: 14 },
      { key: "SENDER_WARD", code: 15 },
      { key: "RECEIVER_PROVINCE", code: 16 },
      { key: "RECEIVER_DISTRICT", code: 17 },
      { key: "RECEIVER_WARD", code: 18 },
      { key: "PRODUCT_WEIGHT", code: 11 },
    ]);
    validateProductType(body.PRODUCT_TYPE);
    const type = validateNationalType(body.TYPE, "TYPE");
    return res.json(buildServiceList(type));
  } catch (error) {
    return next(error);
  }
};

const handleGetPriceAllNlp = (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    requireFields(body, [
      { key: "SENDER_ADDRESS", code: 22 },
      { key: "RECEIVER_ADDRESS", code: 22 },
      { key: "PRODUCT_WEIGHT", code: 11 },
    ]);
    validateProductType(body.PRODUCT_TYPE);
    const type = validateNationalType(body.TYPE, "TYPE");

    const sender = resolveAddress(body.SENDER_ADDRESS as string);
    const receiver = resolveAddress(body.RECEIVER_ADDRESS as string);

    return res.json({
      SENDER_ADDRESS: sender,
      RECEIVER_ADDRESS: receiver,
      RESULT: buildServiceList(type),
    });
  } catch (error) {
    return next(error);
  }
};

const handleGetPrice = (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    requireFields(body, [
      { key: "SENDER_PROVINCE", code: 13 },
      { key: "SENDER_DISTRICT", code: 14 },
      { key: "SENDER_WARD", code: 15 },
      { key: "RECEIVER_PROVINCE", code: 16 },
      { key: "RECEIVER_DISTRICT", code: 17 },
      { key: "RECEIVER_WARD", code: 18 },
      { key: "PRODUCT_WEIGHT", code: 11 },
      { key: "PRODUCT_PRICE", code: 11 },
      { key: "ORDER_SERVICE", code: 9 },
    ]);
    validateProductType(body.PRODUCT_TYPE);
    validateNationalType(body.NATIONAL_TYPE, "NATIONAL_TYPE");

    const breakdown = calculatePrice(body.ORDER_SERVICE as string);
    return res.json(ok(breakdown));
  } catch (error) {
    return next(error);
  }
};

const handleGetPriceNlp = (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    requireFields(body, [
      { key: "SENDER_ADDRESS", code: 22 },
      { key: "RECEIVER_ADDRESS", code: 22 },
      { key: "PRODUCT_WEIGHT", code: 11 },
      { key: "PRODUCT_PRICE", code: 11 },
      { key: "ORDER_SERVICE", code: 9 },
    ]);
    validateProductType(body.PRODUCT_TYPE);
    validateNationalType(body.NATIONAL_TYPE, "NATIONAL_TYPE");

    const breakdown = calculatePrice(body.ORDER_SERVICE as string);
    return res.json(ok(breakdown));
  } catch (error) {
    return next(error);
  }
};

router.post("/v2/order/getPriceAll", tokenMiddleware, handleGetPriceAll);
router.post("/v2/order/getPriceAllNlp", tokenMiddleware, handleGetPriceAllNlp);
router.post("/v2/order/getPrice", tokenMiddleware, handleGetPrice);
router.post("/v2/order/getPriceNlp", tokenMiddleware, handleGetPriceNlp);

export default router;
