import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

export const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.header("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      status: 401,
      error: true,
      message: "Authorization Bearer token is required",
    });
  }

  const token = authHeader.replace("Bearer ", "").trim();
  const jwtSecret = process.env.JWT_SECRET || "dev_secret_change_me";

  try {
    jwt.verify(token, jwtSecret);
    return next();
  } catch (_error) {
    return res.status(401).json({
      status: 401,
      error: true,
      message: "Invalid or expired token",
    });
  }
};
