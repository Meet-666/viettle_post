import { Router, Request, Response } from "express";
import { config } from "../config";
import {
  persistInboundWebhook,
  type InboundWebhookBody,
} from "../webhook/inboundWebhook.service";

const router = Router();

const inboundHandler = (req: Request, res: Response) => {
  const authExpected = config.webhookExpectedAuthorization;
  if (authExpected) {
    const got = (req.headers.authorization || "").trim();
    if (got !== authExpected) {
      console.warn("[inbound-webhook] unauthorized Authorization header", {
        ip: req.ip,
      });
      return res.status(401).json({
        error: true,
        message: "Invalid Authorization header",
      });
    }
    const data = req.body.DATA;
    if (!data) {
      console.warn("[inbound-webhook] no DATA", { ip: req.ip });
      return res.status(400).json({
        error: true,
        message: "No DATA",
      });
    }
  }

  const body = req.body as InboundWebhookBody;
  if (body.TOKEN !== config.webhookToken) {
    console.warn("[inbound-webhook] invalid TOKEN", { ip: req.ip });
    return res.status(401).json({
      error: true,
      message: "Invalid webhook TOKEN",
    });
  }

  res.status(200).json({ received: true });

  void persistInboundWebhook(body).catch((err) => {
    console.error("[inbound-webhook] persist failed:", err);
  });
};

router.post("/api/webhooks/viettelpost", inboundHandler);
router.post("/webhook/viettelpost", inboundHandler);

export default router;
