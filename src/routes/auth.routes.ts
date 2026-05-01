import { Router, Request, Response, NextFunction } from "express";
import accounts from "../data/accounts.json";
import { TOKEN_PREFIX } from "../config";
import { ok } from "../utils/envelope";
import { vtpError } from "../utils/errors";

type Account = (typeof accounts)[number];

const router = Router();

const issueToken = (username: string) =>
  `${TOKEN_PREFIX}MOCK_${username.replace(/[^a-zA-Z0-9_-]/g, "_")}_${Date.now()}.signature`;

const buildLoginResponse = (account: Account, token: string) => ({
  userId: account.userId,
  token,
  partner: account.partner,
  phone: account.phone,
  postcode: account.postcode,
  expired: 0,
  encrypted: null,
  source: account.source,
});

const handleLogin = (req: Request, res: Response, next: NextFunction) => {
  try {
    const { USERNAME, PASSWORD } = (req.body ?? {}) as { USERNAME?: string; PASSWORD?: string };
    if (!USERNAME || !PASSWORD) {
      return next(vtpError(4));
    }
    const account = (accounts as Account[]).find(
      (a) => a.USERNAME === USERNAME && a.PASSWORD === PASSWORD,
    );
    if (!account) {
      return next(vtpError(4));
    }
    const token = issueToken(USERNAME);
    return res.json(ok(buildLoginResponse(account, token)));
  } catch (error) {
    return next(error);
  }
};

router.post("/v2/user/Login", handleLogin);

router.post("/v2/user/ownerconnect", (req, res, next) => {
  try {
    const { USERNAME, PASSWORD } = (req.body ?? {}) as { USERNAME?: string; PASSWORD?: string };
    if (!USERNAME || !PASSWORD) {
      return next(vtpError(4));
    }
    const account = (accounts as Account[]).find(
      (a) => a.USERNAME === USERNAME && a.PASSWORD === PASSWORD,
    );
    if (!account) {
      return next(vtpError(4));
    }
    const token = issueToken(`OWNER_${USERNAME}`);
    return res.json(ok(buildLoginResponse(account, token)));
  } catch (error) {
    return next(error);
  }
});

router.post("/v2/user/LoginVTP", (req, res, next) => {
  try {
    const { token } = (req.body ?? {}) as { token?: string };
    if (!token || token.trim() === "") {
      return next(vtpError(4));
    }
    const fallback = (accounts as Account[])[0];
    const issued = issueToken(`SECRET_${token.slice(0, 8)}`);
    return res.json(ok(buildLoginResponse(fallback, issued)));
  } catch (error) {
    return next(error);
  }
});

export default router;
