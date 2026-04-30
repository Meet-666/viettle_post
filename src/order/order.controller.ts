import { Request, Response } from "express";
import { orderService } from "./order.service";

const calculateCharges = async (req: Request, res: Response) => {
  try {
    const result = await orderService.calculateCharges(req.body);
    return res.status(result.statusCode).json(result.body);
  } catch (_error) {
    return res.status(500).json({
      status: 500,
      error: true,
      message: "Failed to calculate charges",
    });
  }
};

const createOrder = async (req: Request, res: Response) => {
  try {
    const result = await orderService.createOrder(req.body);
    return res.status(result.statusCode).json(result.body);
  } catch (_error) {
    return res.status(500).json({
      status: 500,
      error: true,
      message: "Failed to create order",
    });
  }
};

const updateOrder = async (req: Request, res: Response) => {
  try {
    const result = await orderService.updateOrder(req.body);
    return res.status(result.statusCode).json(result.body);
  } catch (_error) {
    return res.status(500).json({
      status: 500,
      error: true,
      message: "Failed to update order",
    });
  }
};

const printingCode = async (req: Request, res: Response) => {
  try {
    const result = await orderService.generatePrintingCode(req.body);
    return res.status(result.statusCode).json(result.body);
  } catch (_error) {
    return res.status(500).json({
      status: 500,
      error: true,
      message: "Failed to generate printing code",
      data: null,
    });
  }
};

export const orderController = {
  calculateCharges,
  createOrder,
  updateOrder,
  printingCode,
};
