import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import users from "../data/users.json";

type LoginPayload = {
  username: string;
  password: string;
};

export const loginUser = async ({ username, password }: LoginPayload) => {
  const user = users.find((item) => item.username === username);
  if (!user) {
    return null;
  }

  const isPasswordValid = await bcrypt.compare(password, user.password);
  if (!isPasswordValid) {
    return null;
  }

  const jwtSecret = process.env.JWT_SECRET || "dev_secret_change_me";
  return jwt.sign({ userId: user.id, username: user.username }, jwtSecret, {
    expiresIn: "30d",
  });
};

export const authService = {
  loginUser,
};
