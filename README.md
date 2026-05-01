# viettelpost-mock

Drop-in dummy backend that mirrors the Viettel Post (VTP) API surface used by the AllRangeKit admin dashboard.

When the real partner token + account land, the admin app only changes one env var (`VTP_BASE_URL`) and everything keeps working — every path, header, payload and response shape here matches the spec in [`VIETTELPOST_DUMMY_BACKEND_API_SPEC.md`](./VIETTELPOST_DUMMY_BACKEND_API_SPEC.md).

## Quick start

```bash
cp .env.example .env
npm install
npm run dev
# server: http://localhost:3000
```

Import the Postman collection + environment from [`postman/`](./postman) and pick the `Viettel Post Mock (Local)` environment.

Run requests in this order to walk the full happy path:

1. `Auth > Login` (saves `vtpToken`)
2. `Categories V2 > List Provinces / Districts / Wards` (or V3)
3. `Pricing > getPriceAllNlp` (find services)
4. `Orders - Forward Leg > createOrderNlp` (saves `forwardOrderNumber`, kicks off auto webhook progression)
5. `Orders - Reverse Leg > createOrderNlp` (saves `reverseOrderNumber`)
6. `Printing > printing-code` (saves `printCode`) -> `Build Print URLs (mock)`
7. `Mock Control > List Orders` to see every status transition

## What's implemented

| # | Method | Path | Notes |
|---|---|---|---|
| 1 | POST | `/v2/user/Login` | Returns `data.token` (mock JWT). Seed users in `src/data/accounts.json`. |
| 2 | POST | `/v2/user/ownerconnect` | Re-issues a long-term token. |
| 3 | POST | `/v2/user/LoginVTP` | Login with a VTP secret token string. |
| 4 | GET  | `/v2/categories/listProvince` | Seeded V2 provinces. |
| 5 | GET  | `/v2/categories/listDistrict?provinceId=` | V2 districts incl. the special `DISTRICT_VALUE='NEW'` bridge entry per province. |
| 6 | GET  | `/v2/categories/listWards?districtId=` | V2 wards. |
| 7 | GET  | `/v3/categories/listProvinceNew` | V3 (new 2-level admin) provinces. |
| 8 | GET  | `/v3/categories/listWardsNew?provinceId=` | V3 wards (Province -> Ward direct). |
| 9 | POST | `/v2/order/getPriceAll` | Raw JSON array (no envelope). |
| 10 | POST | `/v2/order/getPriceAllNlp` | Free-text addresses; returns resolved sender/receiver IDs. |
| 11 | POST | `/v2/order/getPrice` | Single-service quote envelope. |
| 12 | POST | `/v2/order/getPriceNlp` | Same with NLP addresses. |
| 13 | POST | `/v2/order/createOrder` | Creates order + auto-progresses status via simulator. |
| 14 | POST | `/v2/order/createOrderNlp` | Same, NLP variant. |
| 15 | POST | `/v2/order/edit` | Only valid while stored status `< 200`. |
| 16 | POST | `/v2/order/UpdateOrder` | TYPE 1 approve, 2 approve return, 3 continue delivery, 4 cancel, 5 delete. |
| 17 | POST | `/v2/order/printing-code` | Encrypted code in `message`, `data: null` (per spec quirk). |

### Mock control endpoints (dev-only, not real VTP)

| Method | Path | Purpose |
|---|---|---|
| GET  | `/__mock/orders` | List all stored orders + status history + simulator state. |
| POST | `/__mock/push-status` | Push a single webhook event (`{ ORDER_NUMBER, ORDER_STATUS, NOTE? }`). |
| POST | `/__mock/cancel` | Push status 107 and cancel pending timers. |
| POST | `/__mock/reject` | Push status 503 with `REASON_CODE` (default 30). |
| POST | `/__mock/fail-delivery` | Push status 506 with `REASON_CODE` (default 36); simulator continues. |
| GET  | `/__mock/print-url?code=<printing-code-message>` | Build label URLs — **preferred** (safe for base64 `+`/`/`). Query `env`, `showPostage`. |
| GET  | `/__mock/print-url/:code` | Same via path segment (may break if code contains `/`; use query form above). |

## CLI (mirrors mock control)

```bash
npm run mock -- list
npm run mock -- push 12345678901 200 "Picked up"
npm run mock -- cancel 12345678901
npm run mock -- reject 12345678901 30
npm run mock -- fail-delivery 12345678901 36
npm run mock -- pickup-failed 12345678901
npm run mock -- return 12345678901
```

`MOCK_BASE_URL` env var overrides where the CLI sends its requests (defaults to `http://localhost:${PORT}`).

## Webhook simulator

After every `createOrder` / `createOrderNlp` the simulator schedules POSTs to `ADMIN_WEBHOOK_URL` on this timeline (multiplied by `WEBHOOK_TICK_SECONDS`):

| t+ | Status | Description |
|---|---|---|
| 0s | 103 | Bưu cục cử đi nhận |
| 30s | 104 | Giao cho Bưu tá đi nhận |
| 2m | 200 | Đã nhận hàng |
| 5m | 300 | Đi tuyến phát đi |
| 8m | 400 | Đi tuyến nhận đến |
| 11m | 500 | Đang giao hàng |
| 14m | 501 | Giao thành công (terminal) |

Set `WEBHOOK_TICK_SECONDS=0.05` for ~42-second end-to-end runs. If `ADMIN_WEBHOOK_URL` is empty, webhooks are logged to the console only.

Webhook body matches spec section 11 exactly:

```json
{ "DATA": { "ORDER_NUMBER": "...", "ORDER_REFERENCE": "...", "ORDER_STATUSDATE": "dd/MM/yyyy HH:mm:ss",
            "ORDER_STATUS": 104, "STATUS_NAME": "...", "...": "..." },
  "TOKEN": "shared-secret-change-me" }
```

Final statuses (`101 / 107 / 201 / 501 / 503 / 504`) auto-cancel any pending timers. Each POST has a 1-second client-side timeout so the mock never hangs on a slow admin endpoint.

## Two-leg flows (AllRangeKit context)

The mock is shaped around the two real shipping legs in the workflow:

- **Forward leg** (Order entity): warehouse -> customer. Postman folder `Orders - Forward Leg (kit -> customer)`.
- **Reverse leg** (Test Order entity): customer -> lab. Postman folder `Orders - Reverse Leg (sample -> lab)`.

Both legs use the same VTP endpoints; sender/receiver are simply swapped.

Status mapping (from spec section 13):

| VTP Status | Forward Leg (Order) | Reverse Leg (Test Order) |
|---|---|---|
| 103, 104 | Shipped (out for pickup) | Sample pickup scheduled |
| 200 | Shipped (in transit) | Sample collected |
| 300, 400 | Shipped (in transit) | In transit to lab |
| 500 | Shipped (out for delivery) | Arriving at lab |
| 501 | Delivered | Sample received -> Lab Processing |
| 101, 107, 201 | Cancelled | Cancelled |
| 503, 504 | Rejected | Rejected |
| 506, 507 | Delivery exception | Pickup exception |

## Cutover (when the real token arrives)

1. Update admin env:
   ```env
   VTP_BASE_URL=https://partnerdev.viettelpost.vn   # or partner.viettelpost.vn for prod
   VTP_TOKEN=eyJhbGciOiJFUzI1NiJ9.<real-long-term-token>
   ```
2. Register the admin's `/api/webhooks/viettelpost` URL with VTP support (out of band).
3. Smoke test against dev: Login -> getPriceAll -> createOrderNlp -> confirm tracking -> cancel via UpdateOrder.
4. Verify real VTP starts pushing webhooks to your endpoint.
5. Promote `VTP_BASE_URL` to `https://partner.viettelpost.vn` once dev smoke passes.

This mock can keep running as a regression / fallback target after cutover.

## Project layout

```
viettle_post/
├── postman/
│   ├── viettel_post.postman_collection.json
│   └── viettel_post.postman_environment.json
├── scripts/
│   └── mock.ts                    # CLI wrapper around /__mock/*
└── src/
    ├── index.ts                   # Express bootstrap + router mount
    ├── config.ts                  # env vars + token prefix
    ├── middlewares/
    │   ├── error.middleware.ts    # 404 + VTP error envelope catch-all
    │   └── token.middleware.ts    # `Token` header prefix check
    ├── routes/
    │   ├── auth.routes.ts
    │   ├── categories.routes.ts
    │   ├── pricing.routes.ts
    │   ├── orders.routes.ts
    │   ├── printing.routes.ts
    │   └── mock.routes.ts
    ├── services/
    │   ├── pricing.service.ts
    │   ├── orders.service.ts
    │   └── updateOrder.service.ts
    ├── store/
    │   ├── orders.store.ts        # file-backed src/data/orders.json
    │   └── printCodes.store.ts    # file-backed src/data/printCodes.json
    ├── webhook/
    │   ├── webhookClient.ts       # POST to ADMIN_WEBHOOK_URL with section 11 payload
    │   └── statusSimulator.ts     # cancellable timer chain 103 -> 501
    ├── utils/
    │   ├── envelope.ts            # ok() / err() helpers
    │   ├── errors.ts              # spec section 2 catalog #1 - #24 (VtpError)
    │   ├── orderNumber.ts         # 11-digit numeric tracking number
    │   ├── nlp.ts                 # free-text address -> { PROVINCE_ID, ... }
    │   ├── printUrl.ts            # buildPrintUrls(code, { env, showPostage })
    │   └── dates.ts               # dd/MM/yyyy HH:mm:ss formatter
    └── data/                      # seed JSON (provinces v2/v3, services, etc.)
```

## Error catalog (spec section 2)

All 24 standard messages live in `src/utils/errors.ts` as `vtpError(code)`. Examples:

- Missing `Token` header on a protected route -> #1 `Header Token is required`
- Token doesn't start with `eyJhbGciOiJFUzI1NiJ9.` -> #2 `Token invalid`
- Bad credentials on `/v2/user/Login` -> #4 `Invalid owner account or password!`
- Unknown `ORDER_SERVICE` -> #9 `Incorrect data: ORDER_SERVICE`
- `PRODUCT_TYPE` not in `TH`/`HH` -> #11 `Incorrect data: PRODUCT_TYPE`
- Unknown `ORDER_NUMBER` on edit/print/UpdateOrder -> #7 `Order does not exist`
