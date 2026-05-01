import { NextFunction, Request, Response } from "express";
import { TOKEN_PREFIX } from "../config";
import { vtpError } from "../utils/errors";

export const tokenMiddleware = (req: Request, _res: Response, next: NextFunction) => {
  const token = req.header("Token");

  if (!token || token.trim() === "") {
    return next(vtpError(1));
  }

  if (!token.startsWith(TOKEN_PREFIX)) {
    return next(vtpError(2));
  }

  return next();
};
