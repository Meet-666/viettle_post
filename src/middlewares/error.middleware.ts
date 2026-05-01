import { NextFunction, Request, Response } from "express";
import { err } from "../utils/envelope";
import { VtpError } from "../utils/errors";

export const notFoundHandler = (req: Request, res: Response) => {
  res.status(404).json(err(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

export const errorMiddleware = (
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) => {
  if (error instanceof VtpError) {
    return res.status(error.httpStatus).json(err(error.httpStatus, error.message));
  }

  if (error instanceof SyntaxError && "body" in (error as unknown as Record<string, unknown>)) {
    return res.status(400).json(err(400, "Invalid JSON body"));
  }

  console.error("[viettelpost-mock] unhandled error:", error);
  return res.status(500).json(err(500, "System error"));
};
