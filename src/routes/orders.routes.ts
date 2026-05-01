import { Router, NextFunction, Request, Response } from "express";
import { tokenMiddleware } from "../middlewares/token.middleware";
import { ok } from "../utils/envelope";
import { createOrderById, createOrderByNlp, editOrder } from "../services/orders.service";
import { handleUpdateOrder } from "../services/updateOrder.service";

const router = Router();

router.post(
  "/v2/order/createOrder",
  tokenMiddleware,
  (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = createOrderById((req.body ?? {}) as Record<string, unknown>);
      return res.json(ok(data));
    } catch (error) {
      return next(error);
    }
  },
);

router.post(
  "/v2/order/createOrderNlp",
  tokenMiddleware,
  (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = createOrderByNlp((req.body ?? {}) as Record<string, unknown>);
      return res.json(ok(data));
    } catch (error) {
      return next(error);
    }
  },
);

router.post(
  "/v2/order/edit",
  tokenMiddleware,
  (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = editOrder((req.body ?? {}) as Record<string, unknown>);
      return res.json(ok(data));
    } catch (error) {
      return next(error);
    }
  },
);

router.post(
  "/v2/order/UpdateOrder",
  tokenMiddleware,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await handleUpdateOrder((req.body ?? {}) as Record<string, unknown>);
      return res.json({ status: 200, error: false, message: result.message, data: null });
    } catch (error) {
      return next(error);
    }
  },
);

export default router;
