import dotenv from "dotenv";
dotenv.config();

const BASE_URL = process.env.MOCK_BASE_URL || `http://localhost:${process.env.PORT || 3000}`;

const usage = () => {
  console.log(`Usage: npm run mock -- <command> [args]

Commands:
  list                              List all orders + status history
  push <ORDER> <STATUS> [NOTE]      Push a single status event
  cancel <ORDER>                    Push status 107 (cancel) and stop timers
  reject <ORDER> [REASON_CODE]      Push status 503 (default reason 30)
  fail-delivery <ORDER> [REASON]    Push status 506 (default reason 36)
  pickup-failed <ORDER>             Push status 102 (pickup failed)
  return <ORDER>                    Push status 504 (returned to sender)
`);
};

type FetchOptions = { method?: "GET" | "POST"; body?: unknown };

const callMock = async (path: string, options: FetchOptions = {}) => {
  const url = `${BASE_URL}${path}`;
  const init: RequestInit = {
    method: options.method ?? "GET",
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
  };

  try {
    const response = await fetch(url, init);
    const text = await response.text();
    let data: unknown = text;
    try {
      data = JSON.parse(text);
    } catch {
      // ignore non-JSON
    }
    console.log(`HTTP ${response.status} ${response.statusText}`);
    console.log(JSON.stringify(data, null, 2));
    if (!response.ok) process.exitCode = 1;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Request to ${url} failed: ${message}`);
    process.exitCode = 1;
  }
};

const main = async () => {
  const [command, ...args] = process.argv.slice(2);
  if (!command || command === "help" || command === "--help" || command === "-h") {
    usage();
    return;
  }

  switch (command) {
    case "list":
      await callMock("/__mock/orders");
      return;
    case "push": {
      const [orderNumber, status, ...rest] = args;
      if (!orderNumber || !status) {
        console.error("Usage: push <ORDER> <STATUS> [NOTE]");
        process.exitCode = 1;
        return;
      }
      await callMock("/__mock/push-status", {
        method: "POST",
        body: {
          ORDER_NUMBER: orderNumber,
          ORDER_STATUS: Number(status),
          NOTE: rest.join(" ") || undefined,
        },
      });
      return;
    }
    case "cancel": {
      const [orderNumber] = args;
      if (!orderNumber) {
        console.error("Usage: cancel <ORDER>");
        process.exitCode = 1;
        return;
      }
      await callMock("/__mock/cancel", { method: "POST", body: { ORDER_NUMBER: orderNumber } });
      return;
    }
    case "reject": {
      const [orderNumber, reason] = args;
      if (!orderNumber) {
        console.error("Usage: reject <ORDER> [REASON_CODE]");
        process.exitCode = 1;
        return;
      }
      await callMock("/__mock/reject", {
        method: "POST",
        body: { ORDER_NUMBER: orderNumber, REASON_CODE: reason ?? "30" },
      });
      return;
    }
    case "fail-delivery": {
      const [orderNumber, reason] = args;
      if (!orderNumber) {
        console.error("Usage: fail-delivery <ORDER> [REASON_CODE]");
        process.exitCode = 1;
        return;
      }
      await callMock("/__mock/fail-delivery", {
        method: "POST",
        body: { ORDER_NUMBER: orderNumber, REASON_CODE: reason ?? "36" },
      });
      return;
    }
    case "pickup-failed": {
      const [orderNumber] = args;
      if (!orderNumber) {
        console.error("Usage: pickup-failed <ORDER>");
        process.exitCode = 1;
        return;
      }
      await callMock("/__mock/push-status", {
        method: "POST",
        body: { ORDER_NUMBER: orderNumber, ORDER_STATUS: 102, NOTE: "Nhận hàng không thành công" },
      });
      return;
    }
    case "return": {
      const [orderNumber] = args;
      if (!orderNumber) {
        console.error("Usage: return <ORDER>");
        process.exitCode = 1;
        return;
      }
      await callMock("/__mock/push-status", {
        method: "POST",
        body: { ORDER_NUMBER: orderNumber, ORDER_STATUS: 504, NOTE: "Trả lại người gửi" },
      });
      return;
    }
    default:
      console.error(`Unknown command: ${command}`);
      usage();
      process.exitCode = 1;
  }
};

void main();
