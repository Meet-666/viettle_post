import { Router } from "express";
import { orderController } from "./order.controller";
import { authMiddleware } from "../middlewares/auth.middleware";

const orderRouter = Router();

orderRouter.use(authMiddleware);
orderRouter.post("/calculate-charges", orderController.calculateCharges);
orderRouter.post("/create", orderController.createOrder);
orderRouter.post("/update", orderController.updateOrder);
orderRouter.post("/printing-code", orderController.printingCode);

export default orderRouter;
