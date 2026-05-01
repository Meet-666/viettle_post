import { Router, Request, Response, NextFunction } from "express";
import crypto from "crypto";
import { tokenMiddleware } from "../middlewares/token.middleware";
import { vtpError } from "../utils/errors";
import { printCodesStore } from "../store/printCodes.store";
import { ordersStore } from "../store/orders.store";

const router = Router();

router.post(
  "/v2/order/printing-code",
  tokenMiddleware,
  (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const expiry = Number(body.EXPIRY_TIME);
      const orderArray = body.ORDER_ARRAY as unknown;

      if (!Number.isFinite(expiry) || expiry <= 0) {
        throw vtpError(12, "Missing or invalid EXPIRY_TIME (Unix epoch milliseconds)");
      }

      if (!Array.isArray(orderArray) || orderArray.length === 0) {
        throw vtpError(7, "ORDER_ARRAY must contain 1..100 entries");
      }
      if (orderArray.length > 100) {
        throw vtpError(7, "ORDER_ARRAY must not exceed 100 entries");
      }

      const orders = orderArray.map(String);
      for (const orderNumber of orders) {
        const exists =
          ordersStore.find(orderNumber) || ordersStore.findByPartnerReference(orderNumber);
        if (!exists) {
          throw vtpError(7, `Order does not exist: ${orderNumber}`);
        }
      }

      const code = crypto.randomBytes(32).toString("base64");
      printCodesStore.insert({
        code,
        expiryTime: expiry,
        orderArray: orders,
        createdAt: new Date().toISOString(),
      });

      return res.json({
        status: 200,
        error: false,
        message: code,
        data: null,
      });
    } catch (error) {
      return next(error);
    }
  },
);

export default router;
