import { Request, Response } from "express";
import { authService } from "./auth.service";

export const login = async (req: Request, res: Response) => {
  const { username, password } = req.body as {
    username?: string;
    password?: string;
  };

  if (!username || !password) {
    return res.status(400).json({ message: "username and password are required" });
  }

  const token = await authService.loginUser({ username, password });
  if (!token) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  return res.json({ token });
};

export const authController = {
  login,
};
