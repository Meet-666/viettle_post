import { Router, Request, Response, NextFunction } from "express";
import { ordersStore } from "../store/orders.store";
import { printCodesStore } from "../store/printCodes.store";
import { vtpError } from "../utils/errors";
import { pushStatus, isTerminal } from "../webhook/webhookClient";
import { statusSimulator } from "../webhook/statusSimulator";
import { buildPrintUrls } from "../utils/printUrl";
import reasonCodes from "../data/reasonCodes.json";

const REASONS = reasonCodes as Record<string, string>;

const router = Router();

const resolveOrder = (orderNumber: string) => {
  const order =
    ordersStore.find(orderNumber) || ordersStore.findByPartnerReference(orderNumber);
  if (!order) throw vtpError(7);
  return order;
};

router.get("/__mock/orders", (_req, res) => {
  res.json({
    count: ordersStore.list().length,
    orders: ordersStore.list().map((o) => ({
      vtpOrderNumber: o.vtpOrderNumber,
      partnerReference: o.partnerReference,
      status: o.status,
      simulatorRunning: statusSimulator.isRunning(o.vtpOrderNumber),
      statusHistory: o.statusHistory,
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
    })),
  });
});

router.post("/__mock/push-status", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const orderNumber = body.ORDER_NUMBER ? String(body.ORDER_NUMBER) : "";
    const status = Number(body.ORDER_STATUS);
    if (!orderNumber || !Number.isFinite(status)) {
      throw vtpError(7, "ORDER_NUMBER and ORDER_STATUS are required");
    }

    const order = resolveOrder(orderNumber);
    const result = await pushStatus(order.vtpOrderNumber, status, {
      note: typeof body.NOTE === "string" ? body.NOTE : undefined,
      reasonCode: typeof body.REASON_CODE === "string" ? body.REASON_CODE : undefined,
    });
    if (!result.ok) throw vtpError(8);

    if (isTerminal(status)) {
      statusSimulator.cancel(order.vtpOrderNumber);
    }

    return res.json({ ok: true, status, orderNumber: order.vtpOrderNumber, statusDate: result.statusDate });
  } catch (error) {
    return next(error);
  }
});

router.post("/__mock/cancel", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const orderNumber = body.ORDER_NUMBER ? String(body.ORDER_NUMBER) : "";
    if (!orderNumber) throw vtpError(7);
    const order = resolveOrder(orderNumber);
    statusSimulator.cancel(order.vtpOrderNumber);
    const result = await pushStatus(order.vtpOrderNumber, 107, {
      note: "Đối tác yêu cầu hủy",
    });
    if (!result.ok) throw vtpError(8);
    return res.json({ ok: true, message: "Hủy đơn hàng thành công" });
  } catch (error) {
    return next(error);
  }
});

router.post("/__mock/reject", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const orderNumber = body.ORDER_NUMBER ? String(body.ORDER_NUMBER) : "";
    const reasonCode = body.REASON_CODE ? String(body.REASON_CODE) : "30";
    if (!orderNumber) throw vtpError(7);
    const order = resolveOrder(orderNumber);
    statusSimulator.cancel(order.vtpOrderNumber);
    const result = await pushStatus(order.vtpOrderNumber, 503, {
      reasonCode,
      note: REASONS[reasonCode] ?? "Tiêu hủy theo yêu cầu",
    });
    if (!result.ok) throw vtpError(8);
    return res.json({ ok: true, message: "Đã từ chối đơn hàng" });
  } catch (error) {
    return next(error);
  }
});

router.post("/__mock/fail-delivery", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const orderNumber = body.ORDER_NUMBER ? String(body.ORDER_NUMBER) : "";
    const reasonCode = body.REASON_CODE ? String(body.REASON_CODE) : "36";
    if (!orderNumber) throw vtpError(7);
    const order = resolveOrder(orderNumber);
    const result = await pushStatus(order.vtpOrderNumber, 506, {
      reasonCode,
      note: REASONS[reasonCode] ?? "Giao hàng không thành công",
    });
    if (!result.ok) throw vtpError(8);
    return res.json({ ok: true, message: "Đã ghi nhận giao thất bại" });
  } catch (error) {
    return next(error);
  }
});

const respondPrintUrls = (req: Request, code: string) => {
  const env = req.query.env === "prod" ? "prod" : "dev";
  const showPostage = req.query.showPostage === "0" ? 0 : 1;
  const record = printCodesStore.find(code);
  return {
    code,
    env,
    showPostage,
    found: Boolean(record),
    record,
    urls: buildPrintUrls(code, { env, showPostage }),
  };
};

router.get("/__mock/print-url", (req: Request, res: Response, next: NextFunction) => {
  try {
    const raw = req.query.code;
    const code =
      typeof raw === "string"
        ? raw
        : Array.isArray(raw) && typeof raw[0] === "string"
          ? raw[0]
          : "";
    if (!code.trim()) {
      return res.status(400).json({
        status: 400,
        error: true,
        message: "Query parameter code is required (use POST printing-code message value)",
        data: null,
      });
    }
    return res.json(respondPrintUrls(req, code));
  } catch (error) {
    return next(error);
  }
});

router.get("/__mock/print-url/:code", (req, res) => {
  const code = decodeURIComponent(req.params.code);
  return res.json(respondPrintUrls(req, code));
});

export default router;
