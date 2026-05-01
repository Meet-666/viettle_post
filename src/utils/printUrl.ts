import { config } from "../config";

export type PrintUrls = {
  A5: string;
  A6: string;
  A6_1: string;
  A7: string;
  A7_1: string;
};

export type BuildPrintUrlsOptions = {
  showPostage?: 0 | 1;
  env?: "dev" | "prod";
};

const domainFor = (env: "dev" | "prod") =>
  env === "dev"
    ? "https://dev-release-print.viettelpost.vn"
    : "https://digitalize.viettelpost.vn";

export const buildPrintUrls = (
  code: string,
  options: BuildPrintUrlsOptions = {},
): PrintUrls => {
  const env = options.env ?? config.mockEnv;
  const showPostage = options.showPostage ?? 1;
  const domain = domainFor(env);
  const encoded = encodeURIComponent(code);

  const url = (type: string) =>
    `${domain}/DigitalizePrint/report.do?type=${type}&bill=${encoded}&showPostage=${showPostage}`;

  return {
    A5: url("1"),
    A6: url("2"),
    A6_1: url("a6_1"),
    A7: url("100"),
    A7_1: url("1001"),
  };
};
