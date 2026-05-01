# Viettel Post — Dummy Backend API Specification

> **Purpose of this document:** A complete, copy-pasteable contract for every Viettel Post (VTP) API your AllRangeKit admin dashboard will call. Use this to build a **dummy/mock backend** that mirrors VTP's real API surface. Once your real production token + account are issued, switch the base URL from your dummy server to `https://partner.viettelpost.vn` — no client-side code changes needed.
>
> **Conventions used:**
>
> - All endpoints relative to a base URL.
> - **Dev base URL:** `https://partnerdev.viettelpost.vn`
> - **Prod base URL:** `https://partner.viettelpost.vn`
> - **Dummy base URL (yours):** `https://your-dummy.example.com` (replace with whatever you host)
> - All `Token` values are placeholders — replace with whatever your dummy server hands out.
> - All field tables use: `Field | Type | Required | Description`.
> - For every endpoint: **Headers**, **Body** (with optional fields marked), **Success response**, **Error response**.

---

## Table of Contents

1. [Global Conventions](#1-global-conventions)
2. [Standard Error Catalog](#2-standard-error-catalog)
3. [Authentication APIs](#3-authentication-apis)
   - 3.1 Login (temporary token)
   - 3.2 Owner Connect (long-term token)
   - 3.3 Login via VTP secret token
4. [Address Catalog APIs](#4-address-catalog-apis)
   - 4.1 V2 — List Provinces
   - 4.2 V2 — List Districts
   - 4.3 V2 — List Wards
   - 4.4 V3 — List Provinces (new admin units)
   - 4.5 V3 — List Wards (new admin units)
5. [Service Lookup APIs](#5-service-lookup-apis)
   - 5.1 Get Services by Address ID
   - 5.2 Get Services by Detailed Address (NLP)
6. [Price Calculation APIs](#6-price-calculation-apis)
   - 6.1 Calculate Charge by Address ID
   - 6.2 Calculate Charge by Detailed Address (NLP)
7. [Order Creation APIs](#7-order-creation-apis)
   - 7.1 Create Order by Address ID
   - 7.2 Create Order by Detailed Address (NLP)
8. [Order Edit API](#8-order-edit-api)
9. [Order Status Update API](#9-order-status-update-api-cancel--approve)
10. [Print Shipping Label API](#10-print-shipping-label-api)
11. [Webhook (Inbound to YOUR backend)](#11-webhook-inbound-to-your-backend)
12. [VTP Status Codes Reference](#12-vtp-status-codes-reference)
13. [Status Mapping → AllRangeKit](#13-status-mapping--allrangekit)
14. [Service Codes Cheat Sheet](#14-service-codes-cheat-sheet)
15. [Dummy Backend Implementation Notes](#15-dummy-backend-implementation-notes)
16. [Dummy Response Library (Seed Data)](#16-dummy-response-library-seed-data)

---

## 1) Global Conventions

### Common Request Headers

| Header | Required | Value |
|---|---|---|
| `Token` | Yes (except Login) | Long-term VTP token (`eyJhbGciOi...`) |
| `Content-Type` | Yes | `application/json;charset=UTF-8` |
| `Cookie` | Optional | `SERVERID=A` or `SERVERID=2` (sticky session hint, can be omitted) |

### Common Success Response Envelope

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": { /* endpoint-specific payload */ }
}
```

### Common Error Response Envelope

```json
{
  "status": 400,
  "error": true,
  "message": "Token invalid or expired",
  "data": null
}
```

> **Note:** Some APIs (like `getPriceAll`) return a raw array as the top-level body instead of the envelope. These exceptions are flagged per-endpoint.

---

## 2) Standard Error Catalog

Use these in your dummy backend so error handling matches VTP exactly.

| # | Message | When to return |
|---|---|---|
| 1 | `Header Token is required` | Missing `Token` header |
| 2 | `Token invalid` | Unknown or malformed token |
| 3 | `Token invalid or expired` | Expired token |
| 4 | `Invalid owner account or password!` | Bad credentials at Login |
| 5 | `Groupaddress is invalid` | Unknown `GROUPADDRESS_ID` |
| 6 | `System error` | Catch-all 500 |
| 7 | `Order does not exist` | Unknown `ORDER_NUMBER` |
| 8 | `Order status already exists on the system` | Duplicate status push |
| 9 | `Incorrect data: ORDER_SERVICE` | Unknown service code |
| 10 | `Incorrect data: ORDER_PAYMENT` | Bad payment code |
| 11 | `Incorrect data: PRODUCT_TYPE` | Bad goods type (must be `TH` or `HH`) |
| 12 | `Incorrect data: DELIVERY_DATE` | Past date / wrong format |
| 13 | `Incorrect data: SENDER_PROVINCE` | Bad sender province ID |
| 14 | `Incorrect data: SENDER_DISTRICT` | Bad sender district ID |
| 15 | `Incorrect data: SENDER_WARD` | Bad sender ward ID |
| 16 | `Incorrect data: RECEIVER_PROVINCE` | Bad receiver province ID |
| 17 | `Incorrect data: RECEIVER_DISTRICT` | Bad receiver district ID |
| 18 | `Incorrect data: RECEIVER_WARD` | Bad receiver ward ID |
| 19 | `Price does not apply to this itinerary!` | Service unavailable on route |
| 20 | `Blocking create order, please check the configuration` | Account/route config issue |
| 21 | `Invalid [SENDER_WARD], Invalid [RECEIVER_WARD]` | Ward not within district/province |
| 22 | `Invalid [SENDER_ADDRESS], Invalid [RECEIVER_ADDRESS]` | NLP couldn't parse string |
| 23 | `Invalid [MONEY_COLLECTION]` | COD value invalid |
| 24 | `Invalid [RECEIVER_WARD, RECEIVER_DISTRICT, RECEIVER_PROVINCE]` | Hierarchy mismatch |

---

## 3) Authentication APIs

### 3.1 Login — Get Temporary Token

**Method:** `POST`
**Path:** `/v2/user/Login`

**Headers:**

| Header | Required | Value |
|---|---|---|
| `Content-Type` | Yes | `application/json;charset=UTF-8` |

**Body:**

| Field | Type | Required | Description |
|---|---|---|---|
| `USERNAME` | String | Yes | Phone number registered with VTP |
| `PASSWORD` | String | Yes | Account password |

**Request Example:**

```json
{
  "USERNAME": "0933177454",
  "PASSWORD": "xyz@222"
}
```

**Success Response:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": {
    "userId": 7856551,
    "token": "eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiIwMjE2NDg3ODQxMzYsIlBhcnRuZXIiOjcyMn0.vzaWimV_O16QSatsoB7yz",
    "partner": 7856551,
    "phone": "0933177454",
    "postcode": null,
    "expired": 0,
    "encrypted": null,
    "source": 5
  }
}
```

**Error Response:**

```json
{
  "status": 401,
  "error": true,
  "message": "Invalid owner account or password!",
  "data": null
}
```

---

### 3.2 Owner Connect — Get Long-Term Token (1 year)

**Method:** `POST`
**Path:** `/v2/user/ownerconnect`

**Headers:**

| Header | Required | Value |
|---|---|---|
| `Token` | Yes | Token from step 3.1 |
| `Content-Type` | Yes | `application/json;charset=UTF-8` |

**Body:** Same as Login (3.1).

**Success Response:** Same shape as Login response, but `data.token` is the **1-year token** to store in env vars.

---

### 3.3 Login via VTP Secret Token

> Used when the user generated a token from `viettelpost.vn/cau-hinh-tai-khoan` UI.

**Method:** `POST`
**Path:** `/v2/user/LoginVTP`

**Body:**

| Field | Type | Required | Description |
|---|---|---|---|
| `token` | String | Yes | Secret token copied from VTP web UI |

**Request Example:**

```json
{
  "token": "58346742179D84F2E9"
}
```

**Success Response:** Same shape as Login (3.1).

---

## 4) Address Catalog APIs

> **Important:** Vietnam moved to a 2-level admin system (Province → Ward). VTP exposes both:
> - **V2 (legacy 3-level):** Province → District → Ward
> - **V3 (new 2-level):** Province → Ward
> Use **V3** for new integrations. V2 is documented for backward compat.

### 4.1 V2 — List Provinces

**Method:** `GET`
**Path:** `/v2/categories/listProvince`
**Headers:** None required
**Query Params:** None

**Success Response:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": [
    { "PROVINCE_ID": 1, "PROVINCE_CODE": "HNI", "PROVINCE_NAME": "Hà Nội" },
    { "PROVINCE_ID": 2, "PROVINCE_CODE": "HCM", "PROVINCE_NAME": "Hồ Chí Minh" },
    { "PROVINCE_ID": 3, "PROVINCE_CODE": "HPG", "PROVINCE_NAME": "Hải Phòng" }
  ]
}
```

---

### 4.2 V2 — List Districts

**Method:** `GET`
**Path:** `/v2/categories/listDistrict`

**Query Params:**

| Param | Type | Required | Description |
|---|---|---|---|
| `provinceId` | Integer | Yes | Province ID. Pass `-1` to fetch all districts |

**Request Example:** `GET /v2/categories/listDistrict?provinceId=1`

**Success Response:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": [
    {
      "DISTRICT_ID": 218,
      "DISTRICT_VALUE": "3347",
      "DISTRICT_NAME": "HUYỆN VĂN BÀN",
      "PROVINCE_ID": 20
    },
    {
      "DISTRICT_ID": 100000001,
      "DISTRICT_VALUE": "NEW",
      "DISTRICT_NAME": "Bỏ qua - Sử dụng địa chỉ 2 cấp",
      "PROVINCE_ID": 1
    }
  ]
}
```

> The special `DISTRICT_VALUE: "NEW"` entry is the bridge to the 2-level admin system. Pass that `DISTRICT_ID` to the Ward API to get the new Province→Ward list.

---

### 4.3 V2 — List Wards

**Method:** `GET`
**Path:** `/v2/categories/listWards`

**Query Params:**

| Param | Type | Required | Description |
|---|---|---|---|
| `districtId` | Integer | Yes | District ID. Pass `-1` for all districts |

**Request Example:** `GET /v2/categories/listWards?districtId=12`

**Success Response:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": [
    { "WARDS_ID": 9762, "WARDS_NAME": "XÃ AN THẠNH", "DISTRICT_ID": 563 },
    { "WARDS_ID": 9763, "WARDS_NAME": "XÃ LONG THÀNH BẮC", "DISTRICT_ID": 564 }
  ]
}
```

---

### 4.4 V3 — List Provinces (New Admin Units)

**Method:** `GET`
**Path:** `/v3/categories/listProvinceNew`
**Headers:** None required

**Success Response:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": [
    { "PROVINCE_ID": 5, "PROVINCE_CODE": "ADM1-92", "PROVINCE_NAME": "Thành phố Cần Thơ" },
    { "PROVINCE_ID": 37, "PROVINCE_CODE": "ADM1-46", "PROVINCE_NAME": "Thành phố Huế" }
  ]
}
```

---

### 4.5 V3 — List Wards (New Admin Units)

**Method:** `GET`
**Path:** `/v3/categories/listWardsNew`

**Query Params:**

| Param | Type | Required | Description |
|---|---|---|---|
| `provinceId` | Integer | Yes | Province ID |

**Request Example:** `GET /v3/categories/listWardsNew?provinceId=1`

**Success Response:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": [
    { "WARDS_ID": 9762, "WARDS_NAME": "XÃ AN THẠNH", "PROVINCE_ID": 1 },
    { "WARDS_ID": 9763, "WARDS_NAME": "XÃ LONG THÀNH BẮC", "PROVINCE_ID": 1 }
  ]
}
```

---

## 5) Service Lookup APIs

### 5.1 Get Services by Address ID

**Method:** `POST`
**Path:** `/v2/order/getPriceAll`

**Headers:**

| Header | Required | Value |
|---|---|---|
| `Token` | Yes | Long-term token |
| `Content-Type` | Yes | `application/json;charset=UTF-8` |

**Body:**

| Field | Type | Required | Description |
|---|---|---|---|
| `SENDER_PROVINCE` | Long | Yes | Sender province ID |
| `SENDER_DISTRICT` | Long | Yes | Sender district ID |
| `SENDER_WARD` | Long | Yes | Sender ward ID |
| `RECEIVER_PROVINCE` | Long | Yes | Receiver province ID |
| `RECEIVER_DISTRICT` | Long | Yes | Receiver district ID |
| `RECEIVER_WARD` | Long | Yes | Receiver ward ID |
| `PRODUCT_TYPE` | String | Yes | `TH` (document) or `HH` (parcel) |
| `PRODUCT_WEIGHT` | Long | Yes | Weight in grams |
| `PRODUCT_PRICE` | Long | No | Goods value in VND |
| `MONEY_COLLECTION` | Long | No | COD amount in VND (excl. shipping) |
| `TYPE` | Long | Yes | `0` international, `1` domestic |
| `PRODUCT_LENGTH` | Long | No | Length in cm |
| `PRODUCT_WIDTH` | Long | No | Width in cm |
| `PRODUCT_HEIGHT` | Long | No | Height in cm |

**Request Example:**

```json
{
  "SENDER_DISTRICT": 12,
  "SENDER_PROVINCE": 1,
  "SENDER_WARD": 49876,
  "RECEIVER_DISTRICT": 12,
  "RECEIVER_PROVINCE": 1,
  "RECEIVER_WARD": 49876,
  "PRODUCT_TYPE": "HH",
  "PRODUCT_WEIGHT": 100,
  "PRODUCT_PRICE": 5000000,
  "MONEY_COLLECTION": 5000000,
  "PRODUCT_LENGTH": 0,
  "PRODUCT_WIDTH": 0,
  "PRODUCT_HEIGHT": 0,
  "TYPE": 1
}
```

**Success Response (raw array, no envelope):**

```json
[
  {
    "MA_DV_CHINH": "PHS",
    "TEN_DICHVU": "Nội tỉnh tiết kiệm",
    "GIA_CUOC": 26400,
    "THOI_GIAN": "48 giờ",
    "EXCHANGE_WEIGHT": 0,
    "EXTRA_SERVICE": [
      { "SERVICE_CODE": "GBP", "SERVICE_NAME": "Báo phát", "DESCRIPTION": null },
      { "SERVICE_CODE": "XMG", "SERVICE_NAME": "Thu tiền xem hàng", "DESCRIPTION": null }
    ]
  }
]
```

**Response Field Map:**

| Field | Description |
|---|---|
| `MA_DV_CHINH` | Main service code → use as `ORDER_SERVICE` in create order |
| `TEN_DICHVU` | Main service display name |
| `GIA_CUOC` | Total fee (incl. VAT, excl. surcharges) |
| `THOI_GIAN` | Committed delivery time |
| `EXCHANGE_WEIGHT` | Dimensional weight (grams) |
| `EXTRA_SERVICE[].SERVICE_CODE` | Add-on code → use as `ORDER_SERVICE_ADD` |
| `EXTRA_SERVICE[].SERVICE_NAME` | Add-on display name |

---

### 5.2 Get Services by Detailed Address (NLP)

**Method:** `POST`
**Path:** `/v2/order/getPriceAllNlp`

**Headers:** Same as 5.1.

**Body:**

| Field | Type | Required | Description |
|---|---|---|---|
| `SENDER_ADDRESS` | String | Yes | Free-text sender address |
| `RECEIVER_ADDRESS` | String | Yes | Free-text receiver address |
| `PRODUCT_TYPE` | String | Yes | `TH` or `HH` |
| `PRODUCT_WEIGHT` | Long | Yes | Grams |
| `PRODUCT_PRICE` | Long | No | VND |
| `MONEY_COLLECTION` | Long | No | VND |
| `TYPE` | Long | Yes | `0` or `1` |
| `PRODUCT_LENGTH` | Long | No | cm |
| `PRODUCT_WIDTH` | Long | No | cm |
| `PRODUCT_HEIGHT` | Long | No | cm |

**Request Example:**

```json
{
  "SENDER_ADDRESS": "Đại Mỗ, Nam Từ Liêm, Hà Nội",
  "RECEIVER_ADDRESS": "Định Công, Hoàng Mai, Hà Nội",
  "PRODUCT_TYPE": "HH",
  "PRODUCT_WEIGHT": 100,
  "PRODUCT_PRICE": 5000000,
  "MONEY_COLLECTION": 5000000,
  "PRODUCT_LENGTH": 0,
  "PRODUCT_WIDTH": 0,
  "PRODUCT_HEIGHT": 0,
  "TYPE": 1
}
```

**Success Response:**

```json
{
  "SENDER_ADDRESS": {
    "PROVINCE_ID": 1,
    "DISTRICT_ID": 25,
    "WARD_ID": 498,
    "ADDRESS": "P.Đại Mỗ - Q.Nam Từ Liêm - TP.Hà Nội"
  },
  "RECEIVER_ADDRESS": {
    "PROVINCE_ID": 1,
    "DISTRICT_ID": 4,
    "WARD_ID": 74,
    "ADDRESS": "P.Định Công - Q.Hoàng Mai - TP.Hà Nội"
  },
  "RESULT": [
    {
      "MA_DV_CHINH": "PHS",
      "TEN_DICHVU": "Nội tỉnh tiết kiệm",
      "GIA_CUOC": 16500,
      "THOI_GIAN": "24 giờ",
      "EXCHANGE_WEIGHT": 0,
      "EXTRA_SERVICE": [
        { "SERVICE_CODE": "GGD", "SERVICE_NAME": "Giao Bưu phẩm tại điểm giao dịch", "DESCRIPTION": null }
      ]
    }
  ]
}
```

> **Bonus:** This endpoint also returns the resolved Province/Ward IDs — you can store them on your order record to skip NLP later.

---

## 6) Price Calculation APIs

> Use these when the **service is already chosen** and you only need a price quote (e.g. for a quote screen). If you need a list of services + prices, use 5.1 / 5.2 instead.

### 6.1 Calculate Charge by Address ID

**Method:** `POST`
**Path:** `/v2/order/getPrice`

**Headers:** Same as 5.1.

**Body:**

| Field | Type | Required | Description |
|---|---|---|---|
| `SENDER_PROVINCE` | Long | Yes | |
| `SENDER_DISTRICT` | Long | Yes | |
| `SENDER_WARD` | Long | Yes | |
| `RECEIVER_PROVINCE` | Long | Yes | |
| `RECEIVER_DISTRICT` | Long | Yes | |
| `RECEIVER_WARD` | Long | Yes | |
| `PRODUCT_TYPE` | String | Yes | `TH` or `HH` |
| `PRODUCT_WEIGHT` | Long | Yes | Grams |
| `PRODUCT_PRICE` | Long | Yes | VND |
| `MONEY_COLLECTION` | Long | No | VND |
| `NATIONAL_TYPE` | Long | Yes | `0` or `1` |
| `PRODUCT_LENGTH` | Long | No | cm |
| `PRODUCT_WIDTH` | Long | No | cm |
| `PRODUCT_HEIGHT` | Long | No | cm |
| `ORDER_SERVICE` | String | Yes | Main service code (e.g. `VHT`) |
| `ORDER_SERVICE_ADD` | String | No | Add-on service code |

**Request Example:**

```json
{
  "PRODUCT_WEIGHT": 100,
  "PRODUCT_PRICE": 96000,
  "MONEY_COLLECTION": 0,
  "ORDER_SERVICE": "VHT",
  "ORDER_SERVICE_ADD": "",
  "SENDER_DISTRICT": 12,
  "SENDER_PROVINCE": 1,
  "SENDER_WARD": 49876,
  "RECEIVER_DISTRICT": 12,
  "RECEIVER_PROVINCE": 1,
  "RECEIVER_WARD": 49876,
  "PRODUCT_LENGTH": 0,
  "PRODUCT_WIDTH": 0,
  "PRODUCT_HEIGHT": 0,
  "PRODUCT_TYPE": "HH",
  "NATIONAL_TYPE": 1
}
```

**Success Response:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": {
    "MONEY_TOTAL_OLD": 14700,
    "MONEY_TOTAL": 14700,
    "MONEY_TOTAL_FEE": 13363,
    "MONEY_FEE": 0,
    "MONEY_COLLECTION_FEE": 0,
    "MONEY_OTHER_FEE": 0,
    "MONEY_VAS": 0,
    "MONEY_VAT": 1337,
    "KPI_HT": 48
  }
}
```

**Response Field Map:**

| Field | Description |
|---|---|
| `MONEY_TOTAL` | Total fee (incl. VAT) |
| `MONEY_TOTAL_FEE` | Main service fee (excl. VAT) |
| `MONEY_FEE` | Fuel surcharge |
| `MONEY_COLLECTION_FEE` | COD surcharge |
| `MONEY_OTHER_FEE` | Other surcharges |
| `MONEY_VAT` | VAT amount |
| `KPI_HT` | Committed delivery hours |

---

### 6.2 Calculate Charge by Detailed Address (NLP)

**Method:** `POST`
**Path:** `/v2/order/getPriceNlp`

**Body:**

| Field | Type | Required | Description |
|---|---|---|---|
| `SENDER_ADDRESS` | String | Yes | Free-text |
| `RECEIVER_ADDRESS` | String | Yes | Free-text |
| `PRODUCT_TYPE` | String | Yes | `TH` or `HH` |
| `PRODUCT_WEIGHT` | Long | Yes | Grams |
| `PRODUCT_PRICE` | Long | Yes | VND |
| `MONEY_COLLECTION` | Long | No | VND |
| `NATIONAL_TYPE` | Long | Yes | `0` or `1` |
| `PRODUCT_LENGTH` | Long | No | cm |
| `PRODUCT_WIDTH` | Long | No | cm |
| `PRODUCT_HEIGHT` | Long | No | cm |
| `ORDER_SERVICE` | String | Yes | Main service code |
| `ORDER_SERVICE_ADD` | String | No | Add-on code |

**Request Example:**

```json
{
  "PRODUCT_WEIGHT": 100,
  "PRODUCT_PRICE": 96000,
  "MONEY_COLLECTION": 0,
  "ORDER_SERVICE": "VHT",
  "ORDER_SERVICE_ADD": "",
  "SENDER_ADDRESS": "Đại Mỗ, Nam Từ Liêm, Hà Nội",
  "RECEIVER_ADDRESS": "Định Công, Hoàng Mai, Hà Nội",
  "PRODUCT_LENGTH": 0,
  "PRODUCT_WIDTH": 0,
  "PRODUCT_HEIGHT": 0,
  "PRODUCT_TYPE": "HH",
  "NATIONAL_TYPE": 1
}
```

**Success Response:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": {
    "MONEY_TOTAL_OLD": 16500,
    "MONEY_TOTAL": 16500,
    "MONEY_TOTAL_FEE": 15278,
    "MONEY_FEE": 0,
    "MONEY_COLLECTION_FEE": 0,
    "MONEY_OTHER_FEE": 0,
    "MONEY_VAS": 0,
    "MONEY_VAT": 1222,
    "KPI_HT": 24,
    "EXCHANGE_WEIGHT": 0
  }
}
```

---

## 7) Order Creation APIs

### 7.1 Create Order by Address ID

**Method:** `POST`
**Path:** `/v2/order/createOrder`

**Headers:** Same as 5.1.

**Body:**

| Field | Type | Required | Description |
|---|---|---|---|
| `ORDER_NUMBER` | String | No | Your reference ID. If empty, VTP generates one |
| `CHECK_UNIQUE` | Boolean | No | Reject duplicate `ORDER_NUMBER` |
| `ORDER_TYPE` | Integer | No | Order type (default `1`) |
| `TYPE` | Integer | No | `1` domestic |
| `GROUPADDRESS_ID` | Long | No | Saved warehouse address ID (`0` = none) |
| `CUS_ID` | Long | No | Customer ID (`0` = none) |
| `DELIVERY_DATE` | String | No | Format `dd/MM/yyyy HH:mm:ss` |
| `PRODUCT_NAME` | String | No | Product name |
| `PRODUCT_TYPE` | String | Yes | `TH` or `HH` |
| `ORDER_PAYMENT` | Integer | Yes | `1` sender pays / `2` receiver pays / `3` sender pays + COD |
| `MONEY_COLLECTION` | Long | No | COD VND |
| `PRODUCT_PRICE` | Long | No | Goods value VND |
| `EXTRA_MONEY` | Long | No | Extra fee |
| `PRODUCT_QUANTITY` | Long | No | Default `1` |
| `PRODUCT_WEIGHT` | Long | Yes | Grams |
| `PRODUCT_LENGTH` | Long | No | cm |
| `PRODUCT_WIDTH` | Long | No | cm |
| `PRODUCT_HEIGHT` | Long | No | cm |
| `LIST_ITEM` | Array | No | Line items (see below) |
| `ORDER_SERVICE` | String | Yes | Main service code |
| `ORDER_SERVICE_ADD` | String | No | Add-on code |
| `ORDER_VOUCHER` | String | No | Voucher code |
| `ORDER_NOTE` | String | No | Delivery instructions (max 150 bytes) |
| `SENDER_FULLNAME` | String | Yes | |
| `SENDER_PHONE` | String | Yes | |
| `SENDER_ADDRESS` | String | Yes | Max 150 bytes |
| `SENDER_PROVINCE` | Long | Yes | |
| `SENDER_DISTRICT` | Long | Yes (or `null` for new admin) | |
| `SENDER_WARD` | Long | Yes | |
| `RECEIVER_FULLNAME` | String | Yes | |
| `RECEIVER_PHONE` | String | Yes | |
| `RECEIVER_ADDRESS` | String | Yes | Max 150 bytes |
| `RECEIVER_PROVINCE` | Long | Yes | |
| `RECEIVER_DISTRICT` | Long | Yes (or `null` for new admin) | |
| `RECEIVER_WARD` | Long | Yes | |
| `ENABLE_SORT_CODE` | Boolean | No | Return `SORT_CODE` in response |

**`LIST_ITEM[]` shape:**

| Field | Type | Required | Description |
|---|---|---|---|
| `PRODUCT_NAME` | String | Yes | |
| `PRODUCT_QUANTITY` | Long | Yes | |
| `PRODUCT_WEIGHT` | Long | Yes | Grams |
| `PRODUCT_PRICE` | Long | Yes | VND |

**Request Example:**

```json
{
  "ORDER_NUMBER": "ARK-FWD-12345",
  "CHECK_UNIQUE": true,
  "ORDER_TYPE": 1,
  "TYPE": 1,
  "GROUPADDRESS_ID": 0,
  "CUS_ID": 0,
  "PRODUCT_NAME": "Health Test Kit",
  "PRODUCT_TYPE": "HH",
  "ORDER_PAYMENT": 1,
  "MONEY_COLLECTION": 0,
  "PRODUCT_PRICE": 500000,
  "EXTRA_MONEY": 0,
  "PRODUCT_QUANTITY": 1,
  "PRODUCT_WEIGHT": 500,
  "PRODUCT_LENGTH": 20,
  "PRODUCT_WIDTH": 15,
  "PRODUCT_HEIGHT": 10,
  "LIST_ITEM": [
    { "PRODUCT_NAME": "Health Test Kit", "PRODUCT_QUANTITY": 1, "PRODUCT_WEIGHT": 500, "PRODUCT_PRICE": 500000 }
  ],
  "ORDER_SERVICE": "VCN",
  "ORDER_SERVICE_ADD": "",
  "ORDER_NOTE": "Handle with care - medical kit",
  "SENDER_FULLNAME": "AllRangeKit Warehouse",
  "SENDER_PHONE": "0900000000",
  "SENDER_ADDRESS": "Warehouse address",
  "SENDER_PROVINCE": 1,
  "SENDER_DISTRICT": null,
  "SENDER_WARD": 49902,
  "RECEIVER_FULLNAME": "Customer Name",
  "RECEIVER_PHONE": "0987654321",
  "RECEIVER_ADDRESS": "Customer address",
  "RECEIVER_PROVINCE": 36,
  "RECEIVER_DISTRICT": null,
  "RECEIVER_WARD": 51284,
  "ENABLE_SORT_CODE": true
}
```

**Success Response:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": {
    "ORDER_NUMBER": "15878180012",
    "MONEY_COLLECTION": 0,
    "EXCHANGE_WEIGHT": 500,
    "MONEY_TOTAL": 16500,
    "MONEY_TOTAL_FEE": 15000,
    "MONEY_FEE": 0,
    "MONEY_COLLECTION_FEE": 0,
    "MONEY_OTHER_FEE": 0,
    "MONEY_VAS": 0,
    "MONEY_VAT": 1500,
    "KPI_HT": 48,
    "RECEIVER_PROVINCE": 36,
    "RECEIVER_DISTRICT": 390,
    "RECEIVER_WARD": 51284,
    "SORT_CODE": "HNI-CẦU GIẤY-NAT"
  }
}
```

> **Save `data.ORDER_NUMBER`** on your order record — it's the VTP tracking number used by webhooks, label printing, and cancellation.

---

### 7.2 Create Order by Detailed Address (NLP) — **Recommended**

**Method:** `POST`
**Path:** `/v2/order/createOrderNlp`

**Headers:** Same as 5.1.

**Body:**

| Field | Type | Required | Description |
|---|---|---|---|
| `ORDER_NUMBER` | String | No | Your reference ID |
| `SENDER_FULLNAME` | String | Yes | |
| `SENDER_PHONE` | String | Yes | |
| `SENDER_ADDRESS` | String | Yes | Full address as free text (max 150 bytes) |
| `RECEIVER_FULLNAME` | String | Yes | |
| `RECEIVER_PHONE` | String | Yes | |
| `RECEIVER_ADDRESS` | String | Yes | Full address as free text (max 150 bytes) |
| `PRODUCT_NAME` | String | No | |
| `PRODUCT_QUANTITY` | Long | No | Default `1` |
| `PRODUCT_PRICE` | Long | No | VND |
| `PRODUCT_WEIGHT` | Long | Yes | Grams |
| `PRODUCT_LENGTH` | Long | No | cm |
| `PRODUCT_WIDTH` | Long | No | cm |
| `PRODUCT_HEIGHT` | Long | No | cm |
| `ORDER_PAYMENT` | Integer | Yes | `1` / `2` / `3` |
| `ORDER_SERVICE` | String | Yes | Main service code |
| `PRODUCT_TYPE` | String | Yes | `TH` or `HH` |
| `ORDER_SERVICE_ADD` | String | No | Add-on code |
| `ORDER_NOTE` | String | No | Max 150 bytes |
| `MONEY_COLLECTION` | Long | No | VND |
| `EXTRA_MONEY` | Long | No | |
| `CHECK_UNIQUE` | Boolean | No | Reject duplicate `ORDER_NUMBER` |
| `PRODUCT_DETAIL` | Array | No | Line items |
| `ENABLE_SORT_CODE` | Boolean | No | |

**Request Example (forward leg — kit to customer):**

```json
{
  "ORDER_NUMBER": "ARK-FWD-12345",
  "SENDER_FULLNAME": "AllRangeKit Warehouse",
  "SENDER_ADDRESS": "Số 18, Phường Thạnh Xuân, Quận 12, Hồ Chí Minh",
  "SENDER_PHONE": "0900000000",
  "RECEIVER_FULLNAME": "Nguyễn Văn A",
  "RECEIVER_ADDRESS": "Số 18, Phường Thạnh Xuân, Quận 12, Hồ Chí Minh",
  "RECEIVER_PHONE": "0987654321",
  "PRODUCT_NAME": "Health Test Kit",
  "PRODUCT_QUANTITY": 1,
  "PRODUCT_PRICE": 500000,
  "PRODUCT_WEIGHT": 500,
  "PRODUCT_LENGTH": 20,
  "PRODUCT_WIDTH": 15,
  "PRODUCT_HEIGHT": 10,
  "ORDER_PAYMENT": 1,
  "ORDER_SERVICE": "VCN",
  "PRODUCT_TYPE": "HH",
  "ORDER_SERVICE_ADD": null,
  "ORDER_NOTE": "Handle with care - medical kit",
  "MONEY_COLLECTION": 0,
  "EXTRA_MONEY": 0,
  "CHECK_UNIQUE": true,
  "PRODUCT_DETAIL": [
    { "PRODUCT_NAME": "Health Test Kit", "PRODUCT_QUANTITY": 1, "PRODUCT_PRICE": 500000, "PRODUCT_WEIGHT": 500 }
  ],
  "ENABLE_SORT_CODE": false
}
```

**Request Example (reverse leg — sample pickup from customer):** Same as above, but **swap sender/receiver**:

```json
{
  "ORDER_NUMBER": "ARK-REV-12345",
  "SENDER_FULLNAME": "Nguyễn Văn A",
  "SENDER_ADDRESS": "Số 18, Phường Thạnh Xuân, Quận 12, Hồ Chí Minh",
  "SENDER_PHONE": "0987654321",
  "RECEIVER_FULLNAME": "AllRangeKit Lab",
  "RECEIVER_ADDRESS": "Lab address, Ward, Province",
  "RECEIVER_PHONE": "0900000000",
  "PRODUCT_NAME": "Test Sample Return",
  "PRODUCT_QUANTITY": 1,
  "PRODUCT_PRICE": 0,
  "PRODUCT_WEIGHT": 200,
  "PRODUCT_LENGTH": 15,
  "PRODUCT_WIDTH": 10,
  "PRODUCT_HEIGHT": 5,
  "ORDER_PAYMENT": 1,
  "ORDER_SERVICE": "VCN",
  "PRODUCT_TYPE": "HH",
  "ORDER_NOTE": "Biological sample - keep upright",
  "MONEY_COLLECTION": 0,
  "EXTRA_MONEY": 0,
  "CHECK_UNIQUE": true
}
```

**Success Response:** Same shape as 7.1.

---

## 8) Order Edit API

> **Limitation:** Only works while `ORDER_STATUS < 200` (before pickup).

**Method:** `POST`
**Path:** `/v2/order/edit`

**Headers:** Same as 5.1.

**Body:** Same fields as 7.1, but `ORDER_NUMBER` is **required** (it's the VTP tracking number to edit).

**Request Example:**

```json
{
  "ORDER_NUMBER": "28936127423",
  "SENDER_FULLNAME": "NGUYEN VAN A",
  "SENDER_ADDRESS": "Số 15 Duy Tân, Cầu Giấy, Hà Nội",
  "SENDER_PHONE": "0338082811",
  "RECEIVER_FULLNAME": "Linh Nguyen",
  "RECEIVER_ADDRESS": "Số 1 Ô Chợ Dừa, Đống Đa, Hà Nội",
  "RECEIVER_PHONE": "0338082811",
  "PRODUCT_NAME": "Health Test Kit",
  "PRODUCT_QUANTITY": 1,
  "PRODUCT_PRICE": 500000,
  "PRODUCT_WEIGHT": 500,
  "PRODUCT_TYPE": "HH",
  "ORDER_PAYMENT": 1,
  "ORDER_SERVICE": "VCN",
  "ORDER_NOTE": "Handle with care",
  "MONEY_COLLECTION": 0,
  "EXTRA_MONEY": 0,
  "CHECK_UNIQUE": true
}
```

**Success Response:** Same shape as 7.1 (returns updated fees + tracking).

---

## 9) Order Status Update API (Cancel / Approve)

**Method:** `POST`
**Path:** `/v2/order/UpdateOrder`

**Headers:** Same as 5.1.

**Body:**

| Field | Type | Required | Description |
|---|---|---|---|
| `TYPE` | Integer | Yes | See table below |
| `ORDER_NUMBER` | String | Yes | VTP tracking number |
| `NOTE` | String | No | Reason / context |

**`TYPE` values:**

| Value | Action | When to use |
|---|---|---|
| `1` | Approve order | Normal approval flow |
| `2` | Approve return | When `ORDER_STATUS = 505` and you accept the return |
| `3` | Continue delivery | When `ORDER_STATUS = 505` but you want delivery retried |
| `4` | Cancel order | Only valid while `ORDER_STATUS < 200` |
| `5` | Delete order | Only valid for already-cancelled orders (`ORDER_STATUS = 107`) |

**Request Example (cancel):**

```json
{
  "TYPE": 4,
  "ORDER_NUMBER": "301298000044",
  "NOTE": "Customer cancelled order"
}
```

**Success Response:**

```json
{
  "status": 200,
  "error": false,
  "message": "Hủy đơn hàng thành công",
  "data": null
}
```

---

## 10) Print Shipping Label API

**Method:** `POST`
**Path:** `/v2/order/printing-code`

**Headers:** Same as 5.1.

**Body:**

| Field | Type | Required | Description |
|---|---|---|---|
| `EXPIRY_TIME` | Long | Yes | Unix epoch in **milliseconds** |
| `ORDER_ARRAY` | Array&lt;String&gt; | Yes | Up to 100 VTP tracking numbers |

**Request Example:**

```json
{
  "EXPIRY_TIME": 1735516800000,
  "ORDER_ARRAY": ["301298000044", "301298000045"]
}
```

**Success Response:**

```json
{
  "status": 200,
  "error": false,
  "message": "ISJDgZ3NSiYMtPUk7vTzQK8ZWUDexvvDKIclc0NplOU=",
  "data": null
}
```

> The encrypted code is in the `message` field (not `data`) — quirky but documented.

**Build the print URL:**

| Format | URL template |
|---|---|
| A5 | `https://digitalize.viettelpost.vn/DigitalizePrint/report.do?type=1&bill=${code}&showPostage=1` |
| A6 | `https://digitalize.viettelpost.vn/DigitalizePrint/report.do?type=2&bill=${code}&showPostage=1` |
| A6 alt | `https://digitalize.viettelpost.vn/DigitalizePrint/report.do?type=a6_1&bill=${code}&showPostage=1` |
| A7 | `https://digitalize.viettelpost.vn/DigitalizePrint/report.do?type=100&bill=${code}&showPostage=1` |
| A7 alt | `https://digitalize.viettelpost.vn/DigitalizePrint/report.do?type=1001&bill=${code}&showPostage=1` |

**Dev environment uses a different domain:** `https://dev-release-print.viettelpost.vn/DigitalizePrint/...`

`showPostage=1` shows the fee on the label, `showPostage=0` hides it. For customer-facing returns, use `0`.

**Substitution example:**

```
https://digitalize.viettelpost.vn/DigitalizePrint/report.do?type=2&bill=ISJDgZ3NSiYMtPUk7vTzQK8ZWUDexvvDKIclc0NplOU=&showPostage=0
```

---

## 11) Webhook (Inbound to YOUR Backend)

> **VTP calls YOU** — this is the endpoint your admin backend exposes. VTP will POST status updates here.

**Recommended path on your side:** `POST /api/webhooks/viettelpost`

**Headers VTP will send:**

| Header | Value |
|---|---|
| `Authorization` | Auth token (if you provided one to VTP for verification) |
| `Content-Type` | `application/json;charset=UTF-8` |

**Body VTP sends:**

```json
{
  "DATA": {
    "ORDER_NUMBER": "TUANPAD3024822076",
    "ORDER_REFERENCE": "TUANPAD3024822076",
    "ORDER_STATUSDATE": "10/11/2025 11:07:16",
    "ORDER_STATUS": 104,
    "STATUS_NAME": "Giao cho Bưu tá đi nhận",
    "LOCATION_CURRENTLY": "HNI, GLM, Bưu cục Gia Lâm - HNI - Hà Nội",
    "NOTE": "Phân công bưu tá nhận hàng",
    "MONEY_COLLECTION": 0,
    "MONEY_FEECOD": 1000,
    "MONEY_TOTALFEE": 236115,
    "MONEY_TOTAL": 266884,
    "MONEY_TOTALVAT": 19769,
    "EXPECTED_DELIVERY": "Dịch vụ chưa quy định chỉ tiêu",
    "PRODUCT_WEIGHT": 7100,
    "ORDER_SERVICE": "VHT",
    "ORDER_SERVICE_ADD": null,
    "ORDER_PAYMENT": 1,
    "EXPECTED_DELIVERY_DATE": null,
    "DETAIL": [
      { "CODE": "GNG", "VALUE": 0 }
    ],
    "VOUCHER_VALUE": 0,
    "MONEY_COLLECTION_ORIGIN": null,
    "EMPLOYEE_NAME": "Phạm Minh Đức",
    "EMPLOYEE_PHONE": "84967299927",
    "IS_RETURNING": false,
    "POD": { "IMAGES": [] },
    "REASON_CODE": null,
    "RECEIVER_FULLNAME": "Nguyễn Cường",
    "ORDER_NOTE": "Giao trong giờ hành chính",
    "GROUPADDRESS_ID": null
  },
  "TOKEN": "your-shared-secret"
}
```

**Field reference:**

| Field | Type | Description |
|---|---|---|
| `DATA.ORDER_NUMBER` | String | VTP tracking number |
| `DATA.ORDER_REFERENCE` | String | Your reference ID (the `ORDER_NUMBER` you sent in create) |
| `DATA.ORDER_STATUSDATE` | String | `dd/MM/yyyy HH:mm:ss` |
| `DATA.ORDER_STATUS` | Integer | Status code (see §12) |
| `DATA.STATUS_NAME` | String | Vietnamese description |
| `DATA.LOCATION_CURRENTLY` | String | Where the parcel is |
| `DATA.NOTE` | String | Status note |
| `DATA.REASON_CODE` | String | Failure reason (see §12) |
| `DATA.IS_RETURNING` | Boolean | Whether on return journey |
| `DATA.POD.IMAGES` | Array | Proof-of-delivery image URLs (only if enabled by VTP support) |
| `DATA.EMPLOYEE_NAME` | String | Postal worker handling it |
| `DATA.EMPLOYEE_PHONE` | String | Postal worker phone |
| `TOKEN` | String | Shared secret for verifying webhook origin |

**Critical webhook rules:**

1. Respond `HTTP 200` in **under 1 second**.
2. VTP retries up to **5 times** on non-200 responses.
3. **Duplicates will arrive** — dedupe by `(ORDER_NUMBER, ORDER_STATUS, ORDER_STATUSDATE)`.
4. Each VTP account gets **one webhook URL** — use authorization mechanism if you have sub-accounts.
5. After final statuses (`101 / 107 / 201 / 501 / 503 / 504`) no more updates come, but rogue late events should still return 200.
6. Always verify `TOKEN` matches your shared secret before trusting.

**Recommended response:**

```json
{ "received": true }
```

with HTTP 200.

---

## 12) VTP Status Codes Reference

### Status List

| Code | Name (English) | Final? |
|---|---|---|
| 101 | VTP cancels pickup | Yes |
| 102 | Package pickup failed | No |
| 103 | Post office dispatched for pickup | No |
| 104 | Postal worker dispatched for pickup | No (intermediate) |
| 107 | Partner requested cancellation | Yes |
| 200 | Goods picked up successfully | No |
| 201 | VTP cancels the order | Yes |
| 202 | Edit shipping slip | No |
| 300 | Outgoing dispatch (package closed) | No |
| 400 | Incoming dispatch (handover) | No |
| 500 | Out for delivery | No |
| 501 | Delivery successful | Yes |
| 503 | Destroyed at customer request | Yes |
| 504 | Returned to sender | Yes |
| 505 | Request for refund | No |
| 506 | Delivery failed | No |
| 507 | Customer arrived at post office | No |
| 508 | Forward delivery requested | No |
| 509 | Forwarded to another post office | No |
| 515 | Return approved | No |
| 550 | Customer requests forward delivery | No |

### Failure Reason Codes (when `ORDER_STATUS = 505 / 506 / 507`)

| Reason Code | Reason Name |
|---|---|
| 20 | Incorrect color |
| 21 | Incorrect size |
| 22 | Incorrect layout |
| 23 | Poor quality |
| 24 | No inspection allowed |
| 25 | Incorrect quantity |
| 26 | Incorrect COD |
| 27 | Incorrect recipient phone format |
| 30 | Customer no need to receive |
| 31 | Customer did not place an order |
| 32 | Incorrect address |
| 35 | Recipient schedules redelivery |
| 36 | Recipient unable to contact |
| 37 | Postal service schedules redelivery |
| 38 | Recipient comes to post office |
| 43 | Sender requested return |
| 46 | Recipient requested redelivery (multi-attempt) |
| 47 | Recipient unable to contact (multi-attempt) |

---

## 13) Status Mapping → AllRangeKit

### Forward Leg (You → Customer): your **Order** entity

| VTP Code | AllRangeKit Order Status |
|---|---|
| 103, 104 | Shipped (out for pickup from warehouse) |
| 200, 300, 400 | Shipped (in transit) |
| 500 | Shipped (out for delivery) |
| 501 | **Delivered** ✅ |
| 101, 107, 201 | **Cancelled** |
| 503, 504 | **Rejected** |
| 506, 507 | Delivery exception (still Shipped, surface in admin) |

### Reverse Leg (Customer → Lab): your **Test Order** entity

| VTP Code | AllRangeKit Test Order Status |
|---|---|
| 103, 104 | Sample pickup scheduled |
| 200 | **Sample collected** |
| 300, 400 | In transit to lab |
| 500 | Arriving at lab |
| 501 | **Sample received** → trigger internal "Lab Processing" |
| 101, 107, 201 | **Cancelled** |
| 503, 504 | **Rejected** |
| 506, 507 | Pickup exception |

> **Lab Processing → Complete** is your internal transition (VTP doesn't know about it). After your lab finishes processing, your admin moves status to **Complete** manually or via lab integration.

---

## 14) Service Codes Cheat Sheet

> Don't hardcode these — fetch via `/v2/order/getPriceAll` (5.1) per route. This is just a reference of what you'll typically see.

### Main Services (`MA_DV_CHINH` → `ORDER_SERVICE`)

| Code | Vietnamese Name | English Meaning |
|---|---|---|
| `VCN` | Chuyển phát nhanh | Express delivery |
| `VHT` | Tiết kiệm | Economy / standard |
| `PHS` | Nội tỉnh tiết kiệm | Intra-province economy |
| `LCOD` | Chuyển phát COD | COD express |
| `EMS` | EMS (chuyển phát nhanh quốc tế) | International EMS |

### Common Add-on Services (`SERVICE_CODE` → `ORDER_SERVICE_ADD`)

| Code | Name |
|---|---|
| `GBP` | Báo phát (delivery confirmation) |
| `XMG` | Thu tiền xem hàng (pay-on-inspection) |
| `GGD` | Giao tại điểm giao dịch (deliver at office) |
| `GNG` | Giao nguyên gốc (original goods unchanged) |

### Payment Codes (`ORDER_PAYMENT`)

| Code | Meaning |
|---|---|
| `1` | Sender pays shipping |
| `2` | Receiver pays shipping |
| `3` | Sender pays + collect COD from receiver |

### Goods Type (`PRODUCT_TYPE`)

| Code | Meaning |
|---|---|
| `TH` | Document |
| `HH` | Parcel |

---

## 15) Dummy Backend Implementation Notes

### Suggested project structure

```
viettelpost-mock/
├── src/
│   ├── server.ts                 // Express/Fastify entry
│   ├── routes/
│   │   ├── auth.ts               // /v2/user/Login, /ownerconnect, /LoginVTP
│   │   ├── categories.ts         // /v2/categories/*, /v3/categories/*
│   │   ├── pricing.ts            // /v2/order/getPrice*, /getPriceAll*
│   │   ├── orders.ts             // /v2/order/createOrder*, /edit, /UpdateOrder
│   │   └── printing.ts           // /v2/order/printing-code
│   ├── middleware/
│   │   ├── token.ts              // Validate Token header
│   │   └── error.ts              // Standard error envelope
│   ├── data/
│   │   ├── provinces.json        // Seeded province list
│   │   ├── districts.json
│   │   ├── wards.json
│   │   └── services.json         // Seeded service codes
│   ├── webhook-simulator/
│   │   └── pushStatus.ts         // CLI/cron to push fake status webhooks
│   └── store/
│       └── orders.ts             // In-memory order map
└── README.md
```

### Token strategy for the mock

- On `/v2/user/Login`, return a fake JWT-looking string like:
  `eyJhbGciOiJFUzI1NiJ9.MOCK_${USERNAME}_${timestamp}.signature`
- On every protected endpoint, accept any token starting with `eyJhbGciOiJFUzI1NiJ9.` — that's enough to mirror VTP's "looks valid" check.
- Reject missing/empty Token with error #1 (`Header Token is required`).

### Order ID generation

Mimic VTP's tracking number format (numeric string, ~11 digits):

```
ORDER_NUMBER = randomInt(10000000000, 99999999999).toString()
```

Store internally:

```ts
type MockOrder = {
  vtpOrderNumber: string;          // generated by mock
  partnerReference: string;        // ORDER_NUMBER from request
  status: number;                  // start at 103
  statusHistory: { code: number; at: Date; note: string }[];
  payload: object;                 // full create-request body
  createdAt: Date;
};
```

### Webhook simulator

The most useful piece of the mock is a **status-progression simulator**. After an order is created, schedule fake webhook calls to your admin backend on this timeline:

| t+ | Status | Description |
|---|---|---|
| 0s | 103 | Post office dispatched |
| 30s | 104 | Postal worker assigned |
| 2m | 200 | Picked up |
| 5m | 300 | Outgoing dispatch |
| 8m | 400 | Incoming dispatch |
| 11m | 500 | Out for delivery |
| 14m | 501 | Delivered ✅ |

Add CLI commands to manually trigger specific terminal states (cancel, reject, return) for testing edge cases:

```bash
npx mock cancel ORDER_NUMBER
npx mock reject ORDER_NUMBER --reason 32
npx mock fail-delivery ORDER_NUMBER --reason 36
```

### Cutover checklist (when real token arrives)

1. Set env vars:
   ```env
   VTP_BASE_URL=https://partner.viettelpost.vn
   VTP_TOKEN=eyJhbGciOiJFUzI1NiJ9.<real-token>
   ```
   (was `VTP_BASE_URL=https://your-mock.example.com` and a fake token before).
2. Register your real webhook URL with VTP support team (not done via API).
3. Smoke test: Login → getPriceAll → createOrderNlp on a real test route → confirm tracking number → cancel via UpdateOrder.
4. Check webhook delivery: VTP will start pushing status updates to your `/api/webhooks/viettelpost` endpoint.
5. Switch dev environment to `https://partnerdev.viettelpost.vn` first if available; cut to prod after.

### Things you don't need to mock

- The actual delivery KPI (`KPI_HT`) — return a fixed number like `48`.
- Real fee calculations — return a stub like `MONEY_TOTAL: 16500` for any request.
- Vietnamese language nuances in `STATUS_NAME` — English translations or pinyin work fine for dev.

---

## Appendix: Complete Endpoint Map

| # | Method | Path | Purpose |
|---|---|---|---|
| 1 | POST | `/v2/user/Login` | Get temp token |
| 2 | POST | `/v2/user/ownerconnect` | Get 1-year token |
| 3 | POST | `/v2/user/LoginVTP` | Login via VTP secret token |
| 4 | GET  | `/v2/categories/listProvince` | V2 provinces |
| 5 | GET  | `/v2/categories/listDistrict?provinceId=` | V2 districts |
| 6 | GET  | `/v2/categories/listWards?districtId=` | V2 wards |
| 7 | GET  | `/v3/categories/listProvinceNew` | V3 provinces |
| 8 | GET  | `/v3/categories/listWardsNew?provinceId=` | V3 wards |
| 9 | POST | `/v2/order/getPriceAll` | List services + prices by ID |
| 10 | POST | `/v2/order/getPriceAllNlp` | List services + prices by NLP address |
| 11 | POST | `/v2/order/getPrice` | Quote one service by ID |
| 12 | POST | `/v2/order/getPriceNlp` | Quote one service by NLP address |
| 13 | POST | `/v2/order/createOrder` | Create order by ID |
| 14 | POST | `/v2/order/createOrderNlp` | Create order by NLP address |
| 15 | POST | `/v2/order/edit` | Edit order (status &lt; 200) |
| 16 | POST | `/v2/order/UpdateOrder` | Approve / cancel / delete |
| 17 | POST | `/v2/order/printing-code` | Get print code for label |
| — | POST | `/api/webhooks/viettelpost` | **Your endpoint** — VTP pushes status here |

---

## 16) Dummy Response Library (Seed Data)

> **Use this section as drop-in seed data for your mock backend.** Every endpoint that returns lists, addresses, services, or order objects has a richer realistic response here that you can copy directly into JSON files / route handlers. Single-record endpoints reuse the examples already in Sections 3–10.

### 16.1 Auth — Login / Owner Connect

**`POST /v2/user/Login` — success:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": {
    "userId": 7856551,
    "token": "eyJhbGciOiJFUzI1NiJ9.MOCK_LOGIN_TOKEN_0933177454_1730000000.signature",
    "partner": 7856551,
    "phone": "0933177454",
    "postcode": null,
    "expired": 0,
    "encrypted": null,
    "source": 5
  }
}
```

**`POST /v2/user/Login` — wrong password:**

```json
{
  "status": 401,
  "error": true,
  "message": "Invalid owner account or password!",
  "data": null
}
```

**`POST /v2/user/Login` — missing field:**

```json
{
  "status": 400,
  "error": true,
  "message": "USERNAME and PASSWORD are required",
  "data": null
}
```

**`POST /v2/user/ownerconnect` — success (long-term token):**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": {
    "userId": 7856551,
    "token": "eyJhbGciOiJFUzI1NiJ9.MOCK_LONGTERM_TOKEN_0933177454_1year.signature",
    "partner": 7856551,
    "phone": "0933177454",
    "postcode": null,
    "expired": 31536000,
    "encrypted": null,
    "source": 5
  }
}
```

**`POST /v2/user/ownerconnect` — missing/invalid temp token:**

```json
{
  "status": 401,
  "error": true,
  "message": "Token invalid or expired",
  "data": null
}
```

---

### 16.2 V2 Provinces — Full Realistic List

**`GET /v2/categories/listProvince`:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": [
    { "PROVINCE_ID": 1, "PROVINCE_CODE": "HNI", "PROVINCE_NAME": "Hà Nội" },
    { "PROVINCE_ID": 2, "PROVINCE_CODE": "HCM", "PROVINCE_NAME": "Hồ Chí Minh" },
    { "PROVINCE_ID": 3, "PROVINCE_CODE": "HPG", "PROVINCE_NAME": "Hải Phòng" },
    { "PROVINCE_ID": 4, "PROVINCE_CODE": "DNG", "PROVINCE_NAME": "Đà Nẵng" },
    { "PROVINCE_ID": 5, "PROVINCE_CODE": "CTH", "PROVINCE_NAME": "Cần Thơ" },
    { "PROVINCE_ID": 6, "PROVINCE_CODE": "AGG", "PROVINCE_NAME": "An Giang" },
    { "PROVINCE_ID": 7, "PROVINCE_CODE": "BTE", "PROVINCE_NAME": "Bà Rịa - Vũng Tàu" },
    { "PROVINCE_ID": 8, "PROVINCE_CODE": "BGG", "PROVINCE_NAME": "Bắc Giang" },
    { "PROVINCE_ID": 9, "PROVINCE_CODE": "BKN", "PROVINCE_NAME": "Bắc Kạn" },
    { "PROVINCE_ID": 10, "PROVINCE_CODE": "BLU", "PROVINCE_NAME": "Bạc Liêu" },
    { "PROVINCE_ID": 11, "PROVINCE_CODE": "BNH", "PROVINCE_NAME": "Bắc Ninh" },
    { "PROVINCE_ID": 12, "PROVINCE_CODE": "BTR", "PROVINCE_NAME": "Bến Tre" },
    { "PROVINCE_ID": 13, "PROVINCE_CODE": "BDH", "PROVINCE_NAME": "Bình Định" },
    { "PROVINCE_ID": 14, "PROVINCE_CODE": "BDG", "PROVINCE_NAME": "Bình Dương" },
    { "PROVINCE_ID": 15, "PROVINCE_CODE": "BPC", "PROVINCE_NAME": "Bình Phước" },
    { "PROVINCE_ID": 16, "PROVINCE_CODE": "BTN", "PROVINCE_NAME": "Bình Thuận" },
    { "PROVINCE_ID": 17, "PROVINCE_CODE": "CMU", "PROVINCE_NAME": "Cà Mau" },
    { "PROVINCE_ID": 18, "PROVINCE_CODE": "CBG", "PROVINCE_NAME": "Cao Bằng" },
    { "PROVINCE_ID": 19, "PROVINCE_CODE": "DLK", "PROVINCE_NAME": "Đắk Lắk" },
    { "PROVINCE_ID": 20, "PROVINCE_CODE": "DNG", "PROVINCE_NAME": "Đồng Nai" },
    { "PROVINCE_ID": 21, "PROVINCE_CODE": "DTP", "PROVINCE_NAME": "Đồng Tháp" },
    { "PROVINCE_ID": 22, "PROVINCE_CODE": "GLI", "PROVINCE_NAME": "Gia Lai" },
    { "PROVINCE_ID": 23, "PROVINCE_CODE": "HGG", "PROVINCE_NAME": "Hà Giang" },
    { "PROVINCE_ID": 24, "PROVINCE_CODE": "HNM", "PROVINCE_NAME": "Hà Nam" },
    { "PROVINCE_ID": 25, "PROVINCE_CODE": "HTH", "PROVINCE_NAME": "Hà Tĩnh" },
    { "PROVINCE_ID": 26, "PROVINCE_CODE": "HDG", "PROVINCE_NAME": "Hải Dương" },
    { "PROVINCE_ID": 27, "PROVINCE_CODE": "HBH", "PROVINCE_NAME": "Hòa Bình" },
    { "PROVINCE_ID": 28, "PROVINCE_CODE": "HGG", "PROVINCE_NAME": "Hậu Giang" },
    { "PROVINCE_ID": 29, "PROVINCE_CODE": "HYN", "PROVINCE_NAME": "Hưng Yên" },
    { "PROVINCE_ID": 30, "PROVINCE_CODE": "KHA", "PROVINCE_NAME": "Khánh Hòa" },
    { "PROVINCE_ID": 31, "PROVINCE_CODE": "KGG", "PROVINCE_NAME": "Kiên Giang" },
    { "PROVINCE_ID": 32, "PROVINCE_CODE": "KTM", "PROVINCE_NAME": "Kon Tum" },
    { "PROVINCE_ID": 33, "PROVINCE_CODE": "LCI", "PROVINCE_NAME": "Lai Châu" },
    { "PROVINCE_ID": 34, "PROVINCE_CODE": "LDG", "PROVINCE_NAME": "Lâm Đồng" },
    { "PROVINCE_ID": 35, "PROVINCE_CODE": "LSN", "PROVINCE_NAME": "Lạng Sơn" },
    { "PROVINCE_ID": 36, "PROVINCE_CODE": "LCI", "PROVINCE_NAME": "Lào Cai" },
    { "PROVINCE_ID": 37, "PROVINCE_CODE": "LAN", "PROVINCE_NAME": "Long An" },
    { "PROVINCE_ID": 38, "PROVINCE_CODE": "QNM", "PROVINCE_NAME": "Quảng Nam" },
    { "PROVINCE_ID": 39, "PROVINCE_CODE": "QNI", "PROVINCE_NAME": "Quảng Ngãi" },
    { "PROVINCE_ID": 40, "PROVINCE_CODE": "QNH", "PROVINCE_NAME": "Quảng Ninh" },
    { "PROVINCE_ID": 41, "PROVINCE_CODE": "TNH", "PROVINCE_NAME": "Thanh Hóa" },
    { "PROVINCE_ID": 42, "PROVINCE_CODE": "TTH", "PROVINCE_NAME": "Thừa Thiên Huế" },
    { "PROVINCE_ID": 43, "PROVINCE_CODE": "TGG", "PROVINCE_NAME": "Tiền Giang" },
    { "PROVINCE_ID": 44, "PROVINCE_CODE": "VLG", "PROVINCE_NAME": "Vĩnh Long" },
    { "PROVINCE_ID": 45, "PROVINCE_CODE": "VPC", "PROVINCE_NAME": "Vĩnh Phúc" }
  ]
}
```

> Vietnam has ~63 provinces; truncated to 45 for brevity. For your seed, either enumerate all 63 or just keep the regions you actually serve.

---

### 16.3 V2 Districts — `provinceId=1` (Hà Nội)

**`GET /v2/categories/listDistrict?provinceId=1`:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": [
    { "DISTRICT_ID": 1,  "DISTRICT_VALUE": "0001", "DISTRICT_NAME": "QUẬN BA ĐÌNH",     "PROVINCE_ID": 1 },
    { "DISTRICT_ID": 2,  "DISTRICT_VALUE": "0002", "DISTRICT_NAME": "QUẬN HOÀN KIẾM",   "PROVINCE_ID": 1 },
    { "DISTRICT_ID": 3,  "DISTRICT_VALUE": "0003", "DISTRICT_NAME": "QUẬN TÂY HỒ",      "PROVINCE_ID": 1 },
    { "DISTRICT_ID": 4,  "DISTRICT_VALUE": "0004", "DISTRICT_NAME": "QUẬN HOÀNG MAI",   "PROVINCE_ID": 1 },
    { "DISTRICT_ID": 5,  "DISTRICT_VALUE": "0005", "DISTRICT_NAME": "QUẬN HAI BÀ TRƯNG","PROVINCE_ID": 1 },
    { "DISTRICT_ID": 6,  "DISTRICT_VALUE": "0006", "DISTRICT_NAME": "QUẬN ĐỐNG ĐA",     "PROVINCE_ID": 1 },
    { "DISTRICT_ID": 7,  "DISTRICT_VALUE": "0007", "DISTRICT_NAME": "QUẬN THANH XUÂN",  "PROVINCE_ID": 1 },
    { "DISTRICT_ID": 8,  "DISTRICT_VALUE": "0008", "DISTRICT_NAME": "QUẬN CẦU GIẤY",    "PROVINCE_ID": 1 },
    { "DISTRICT_ID": 9,  "DISTRICT_VALUE": "0009", "DISTRICT_NAME": "QUẬN LONG BIÊN",   "PROVINCE_ID": 1 },
    { "DISTRICT_ID": 10, "DISTRICT_VALUE": "0010", "DISTRICT_NAME": "QUẬN HÀ ĐÔNG",     "PROVINCE_ID": 1 },
    { "DISTRICT_ID": 11, "DISTRICT_VALUE": "0011", "DISTRICT_NAME": "QUẬN BẮC TỪ LIÊM", "PROVINCE_ID": 1 },
    { "DISTRICT_ID": 12, "DISTRICT_VALUE": "0012", "DISTRICT_NAME": "QUẬN NAM TỪ LIÊM", "PROVINCE_ID": 1 },
    { "DISTRICT_ID": 13, "DISTRICT_VALUE": "0013", "DISTRICT_NAME": "HUYỆN GIA LÂM",    "PROVINCE_ID": 1 },
    { "DISTRICT_ID": 14, "DISTRICT_VALUE": "0014", "DISTRICT_NAME": "HUYỆN ĐÔNG ANH",   "PROVINCE_ID": 1 },
    { "DISTRICT_ID": 15, "DISTRICT_VALUE": "0015", "DISTRICT_NAME": "HUYỆN SÓC SƠN",    "PROVINCE_ID": 1 },
    {
      "DISTRICT_ID": 100000001,
      "DISTRICT_VALUE": "NEW",
      "DISTRICT_NAME": "Bỏ qua - Sử dụng địa chỉ 2 cấp",
      "PROVINCE_ID": 1
    }
  ]
}
```

**`GET /v2/categories/listDistrict?provinceId=999` (invalid):**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": []
}
```

---

### 16.4 V2 Wards — `districtId=12` (Quận Nam Từ Liêm)

**`GET /v2/categories/listWards?districtId=12`:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": [
    { "WARDS_ID": 49870, "WARDS_NAME": "PHƯỜNG CẦU DIỄN",     "DISTRICT_ID": 12 },
    { "WARDS_ID": 49871, "WARDS_NAME": "PHƯỜNG MỸ ĐÌNH 1",    "DISTRICT_ID": 12 },
    { "WARDS_ID": 49872, "WARDS_NAME": "PHƯỜNG MỸ ĐÌNH 2",    "DISTRICT_ID": 12 },
    { "WARDS_ID": 49873, "WARDS_NAME": "PHƯỜNG PHÚ ĐÔ",       "DISTRICT_ID": 12 },
    { "WARDS_ID": 49874, "WARDS_NAME": "PHƯỜNG MỄ TRÌ",       "DISTRICT_ID": 12 },
    { "WARDS_ID": 49875, "WARDS_NAME": "PHƯỜNG TRUNG VĂN",    "DISTRICT_ID": 12 },
    { "WARDS_ID": 49876, "WARDS_NAME": "PHƯỜNG ĐẠI MỖ",       "DISTRICT_ID": 12 },
    { "WARDS_ID": 49877, "WARDS_NAME": "PHƯỜNG TÂY MỖ",       "DISTRICT_ID": 12 },
    { "WARDS_ID": 49878, "WARDS_NAME": "PHƯỜNG XUÂN PHƯƠNG",  "DISTRICT_ID": 12 },
    { "WARDS_ID": 49879, "WARDS_NAME": "PHƯỜNG PHƯƠNG CANH",  "DISTRICT_ID": 12 }
  ]
}
```

---

### 16.5 V3 Provinces (New Admin Units)

**`GET /v3/categories/listProvinceNew`:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": [
    { "PROVINCE_ID": 1,  "PROVINCE_CODE": "ADM1-01", "PROVINCE_NAME": "Thành phố Hà Nội" },
    { "PROVINCE_ID": 2,  "PROVINCE_CODE": "ADM1-79", "PROVINCE_NAME": "Thành phố Hồ Chí Minh" },
    { "PROVINCE_ID": 3,  "PROVINCE_CODE": "ADM1-31", "PROVINCE_NAME": "Thành phố Hải Phòng" },
    { "PROVINCE_ID": 4,  "PROVINCE_CODE": "ADM1-48", "PROVINCE_NAME": "Thành phố Đà Nẵng" },
    { "PROVINCE_ID": 5,  "PROVINCE_CODE": "ADM1-92", "PROVINCE_NAME": "Thành phố Cần Thơ" },
    { "PROVINCE_ID": 37, "PROVINCE_CODE": "ADM1-46", "PROVINCE_NAME": "Thành phố Huế" },
    { "PROVINCE_ID": 11, "PROVINCE_CODE": "ADM1-27", "PROVINCE_NAME": "Tỉnh Bắc Ninh" },
    { "PROVINCE_ID": 14, "PROVINCE_CODE": "ADM1-75", "PROVINCE_NAME": "Tỉnh Bình Dương" },
    { "PROVINCE_ID": 20, "PROVINCE_CODE": "ADM1-75", "PROVINCE_NAME": "Tỉnh Đồng Nai" },
    { "PROVINCE_ID": 30, "PROVINCE_CODE": "ADM1-56", "PROVINCE_NAME": "Tỉnh Khánh Hòa" }
  ]
}
```

---

### 16.6 V3 Wards — `provinceId=1` (Hà Nội)

**`GET /v3/categories/listWardsNew?provinceId=1`:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": [
    { "WARDS_ID": 49870, "WARDS_NAME": "Phường Cầu Diễn",      "PROVINCE_ID": 1 },
    { "WARDS_ID": 49871, "WARDS_NAME": "Phường Mỹ Đình",       "PROVINCE_ID": 1 },
    { "WARDS_ID": 49874, "WARDS_NAME": "Phường Mễ Trì",        "PROVINCE_ID": 1 },
    { "WARDS_ID": 49876, "WARDS_NAME": "Phường Đại Mỗ",        "PROVINCE_ID": 1 },
    { "WARDS_ID": 49877, "WARDS_NAME": "Phường Tây Mỗ",        "PROVINCE_ID": 1 },
    { "WARDS_ID": 49902, "WARDS_NAME": "Phường Hoàn Kiếm",     "PROVINCE_ID": 1 },
    { "WARDS_ID": 49903, "WARDS_NAME": "Phường Ba Đình",       "PROVINCE_ID": 1 },
    { "WARDS_ID": 49904, "WARDS_NAME": "Phường Đống Đa",       "PROVINCE_ID": 1 },
    { "WARDS_ID": 49905, "WARDS_NAME": "Phường Hai Bà Trưng",  "PROVINCE_ID": 1 },
    { "WARDS_ID": 49906, "WARDS_NAME": "Phường Cầu Giấy",      "PROVINCE_ID": 1 },
    { "WARDS_ID": 49907, "WARDS_NAME": "Phường Thanh Xuân",    "PROVINCE_ID": 1 },
    { "WARDS_ID": 49908, "WARDS_NAME": "Phường Tây Hồ",        "PROVINCE_ID": 1 },
    { "WARDS_ID": 49909, "WARDS_NAME": "Phường Long Biên",     "PROVINCE_ID": 1 },
    { "WARDS_ID": 49910, "WARDS_NAME": "Phường Hoàng Mai",     "PROVINCE_ID": 1 },
    { "WARDS_ID": 49911, "WARDS_NAME": "Phường Hà Đông",       "PROVINCE_ID": 1 }
  ]
}
```

---

### 16.7 Get Services by Address ID — Multiple Service Options

**`POST /v2/order/getPriceAll` — typical Hà Nội intra-province parcel:**

```json
[
  {
    "MA_DV_CHINH": "PHS",
    "TEN_DICHVU": "Nội tỉnh tiết kiệm",
    "GIA_CUOC": 16500,
    "THOI_GIAN": "24 giờ",
    "EXCHANGE_WEIGHT": 500,
    "EXTRA_SERVICE": [
      { "SERVICE_CODE": "GBP", "SERVICE_NAME": "Báo phát",                    "DESCRIPTION": "Notify sender on delivery" },
      { "SERVICE_CODE": "XMG", "SERVICE_NAME": "Thu tiền xem hàng",           "DESCRIPTION": "Allow recipient to inspect before paying" },
      { "SERVICE_CODE": "GGD", "SERVICE_NAME": "Giao tại điểm giao dịch",     "DESCRIPTION": "Deliver to post office for pickup" }
    ]
  },
  {
    "MA_DV_CHINH": "VCN",
    "TEN_DICHVU": "Chuyển phát nhanh",
    "GIA_CUOC": 26400,
    "THOI_GIAN": "12 giờ",
    "EXCHANGE_WEIGHT": 500,
    "EXTRA_SERVICE": [
      { "SERVICE_CODE": "GBP", "SERVICE_NAME": "Báo phát",                    "DESCRIPTION": null },
      { "SERVICE_CODE": "XMG", "SERVICE_NAME": "Thu tiền xem hàng",           "DESCRIPTION": null },
      { "SERVICE_CODE": "GNG", "SERVICE_NAME": "Giao nguyên gốc",             "DESCRIPTION": "Original goods unchanged" }
    ]
  },
  {
    "MA_DV_CHINH": "VHT",
    "TEN_DICHVU": "Tiết kiệm",
    "GIA_CUOC": 14700,
    "THOI_GIAN": "48 giờ",
    "EXCHANGE_WEIGHT": 500,
    "EXTRA_SERVICE": [
      { "SERVICE_CODE": "GBP", "SERVICE_NAME": "Báo phát",                    "DESCRIPTION": null }
    ]
  },
  {
    "MA_DV_CHINH": "LCOD",
    "TEN_DICHVU": "Chuyển phát COD",
    "GIA_CUOC": 31200,
    "THOI_GIAN": "24 giờ",
    "EXCHANGE_WEIGHT": 500,
    "EXTRA_SERVICE": [
      { "SERVICE_CODE": "GBP", "SERVICE_NAME": "Báo phát",                    "DESCRIPTION": null },
      { "SERVICE_CODE": "XMG", "SERVICE_NAME": "Thu tiền xem hàng",           "DESCRIPTION": null }
    ]
  }
]
```

**`POST /v2/order/getPriceAll` — route not served:**

```json
{
  "status": 400,
  "error": true,
  "message": "Price does not apply to this itinerary!",
  "data": null
}
```

---

### 16.8 Get Services by Detailed Address (NLP) — Resolved Addresses + Services

**`POST /v2/order/getPriceAllNlp` — typical:**

```json
{
  "SENDER_ADDRESS": {
    "PROVINCE_ID": 1,
    "DISTRICT_ID": 12,
    "WARD_ID": 49876,
    "ADDRESS": "P.Đại Mỗ - Q.Nam Từ Liêm - TP.Hà Nội"
  },
  "RECEIVER_ADDRESS": {
    "PROVINCE_ID": 1,
    "DISTRICT_ID": 4,
    "WARD_ID": 74,
    "ADDRESS": "P.Định Công - Q.Hoàng Mai - TP.Hà Nội"
  },
  "RESULT": [
    {
      "MA_DV_CHINH": "PHS",
      "TEN_DICHVU": "Nội tỉnh tiết kiệm",
      "GIA_CUOC": 16500,
      "THOI_GIAN": "24 giờ",
      "EXCHANGE_WEIGHT": 500,
      "EXTRA_SERVICE": [
        { "SERVICE_CODE": "GBP", "SERVICE_NAME": "Báo phát",          "DESCRIPTION": null },
        { "SERVICE_CODE": "GGD", "SERVICE_NAME": "Giao tại điểm giao dịch", "DESCRIPTION": null }
      ]
    },
    {
      "MA_DV_CHINH": "VCN",
      "TEN_DICHVU": "Chuyển phát nhanh",
      "GIA_CUOC": 26400,
      "THOI_GIAN": "12 giờ",
      "EXCHANGE_WEIGHT": 500,
      "EXTRA_SERVICE": [
        { "SERVICE_CODE": "GBP", "SERVICE_NAME": "Báo phát",          "DESCRIPTION": null }
      ]
    }
  ]
}
```

**`POST /v2/order/getPriceAllNlp` — NLP couldn't parse address:**

```json
{
  "status": 400,
  "error": true,
  "message": "Invalid [SENDER_ADDRESS], Invalid [RECEIVER_ADDRESS]",
  "data": null
}
```

---

### 16.9 Calculate Charge — Several Realistic Scenarios

**`POST /v2/order/getPrice` — domestic, no COD:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": {
    "MONEY_TOTAL_OLD": 16500,
    "MONEY_TOTAL": 16500,
    "MONEY_TOTAL_FEE": 15000,
    "MONEY_FEE": 0,
    "MONEY_COLLECTION_FEE": 0,
    "MONEY_OTHER_FEE": 0,
    "MONEY_VAS": 0,
    "MONEY_VAT": 1500,
    "KPI_HT": 24
  }
}
```

**`POST /v2/order/getPrice` — domestic, with COD 500,000 VND:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": {
    "MONEY_TOTAL_OLD": 22000,
    "MONEY_TOTAL": 22000,
    "MONEY_TOTAL_FEE": 15000,
    "MONEY_FEE": 1500,
    "MONEY_COLLECTION_FEE": 3500,
    "MONEY_OTHER_FEE": 0,
    "MONEY_VAS": 0,
    "MONEY_VAT": 2000,
    "KPI_HT": 48
  }
}
```

**`POST /v2/order/getPrice` — heavy parcel (5 kg) cross-region:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": {
    "MONEY_TOTAL_OLD": 78000,
    "MONEY_TOTAL": 78000,
    "MONEY_TOTAL_FEE": 70000,
    "MONEY_FEE": 1000,
    "MONEY_COLLECTION_FEE": 0,
    "MONEY_OTHER_FEE": 0,
    "MONEY_VAS": 0,
    "MONEY_VAT": 7000,
    "KPI_HT": 72
  }
}
```

**`POST /v2/order/getPrice` — invalid service for route:**

```json
{
  "status": 400,
  "error": true,
  "message": "Price does not apply to this itinerary!",
  "data": null
}
```

---

### 16.10 Create Order — Forward + Reverse Leg Examples

**`POST /v2/order/createOrderNlp` — forward leg success (warehouse → customer):**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": {
    "ORDER_NUMBER": "15878180012",
    "MONEY_COLLECTION": 0,
    "EXCHANGE_WEIGHT": 500,
    "MONEY_TOTAL": 16500,
    "MONEY_TOTAL_FEE": 15000,
    "MONEY_FEE": 0,
    "MONEY_COLLECTION_FEE": 0,
    "MONEY_OTHER_FEE": 0,
    "MONEY_VAS": 0,
    "MONEY_VAT": 1500,
    "KPI_HT": 24,
    "RECEIVER_PROVINCE": 2,
    "RECEIVER_DISTRICT": 12,
    "RECEIVER_WARD": 49876,
    "SORT_CODE": "HCM-Q12-DAI MO"
  }
}
```

**`POST /v2/order/createOrderNlp` — reverse leg success (customer → lab):**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": {
    "ORDER_NUMBER": "15878180099",
    "MONEY_COLLECTION": 0,
    "EXCHANGE_WEIGHT": 200,
    "MONEY_TOTAL": 14700,
    "MONEY_TOTAL_FEE": 13363,
    "MONEY_FEE": 0,
    "MONEY_COLLECTION_FEE": 0,
    "MONEY_OTHER_FEE": 0,
    "MONEY_VAS": 0,
    "MONEY_VAT": 1337,
    "KPI_HT": 48,
    "RECEIVER_PROVINCE": 1,
    "RECEIVER_DISTRICT": 8,
    "RECEIVER_WARD": 49906,
    "SORT_CODE": "HNI-CAU GIAY-LAB"
  }
}
```

**`POST /v2/order/createOrderNlp` — duplicate `ORDER_NUMBER` with `CHECK_UNIQUE: true`:**

```json
{
  "status": 400,
  "error": true,
  "message": "Order ARK-FWD-12345 already exists in the system",
  "data": null
}
```

**`POST /v2/order/createOrderNlp` — bad service code:**

```json
{
  "status": 400,
  "error": true,
  "message": "Incorrect data: ORDER_SERVICE",
  "data": null
}
```

**`POST /v2/order/createOrderNlp` — NLP can't resolve address:**

```json
{
  "status": 400,
  "error": true,
  "message": "Invalid [RECEIVER_ADDRESS]",
  "data": null
}
```

---

### 16.11 Edit Order — Success + Failure

**`POST /v2/order/edit` — success:**

```json
{
  "status": 200,
  "error": false,
  "message": "OK",
  "data": {
    "ORDER_NUMBER": "15878180012",
    "MONEY_COLLECTION": 0,
    "EXCHANGE_WEIGHT": 500,
    "MONEY_TOTAL": 16500,
    "MONEY_TOTAL_FEE": 15000,
    "MONEY_FEE": 0,
    "MONEY_COLLECTION_FEE": 0,
    "MONEY_OTHER_FEE": 0,
    "MONEY_VAS": 0,
    "MONEY_VAT": 1500,
    "KPI_HT": 24,
    "RECEIVER_PROVINCE": 2,
    "RECEIVER_DISTRICT": 12,
    "RECEIVER_WARD": 49876,
    "SORT_CODE": "HCM-Q12-NEW"
  }
}
```

**`POST /v2/order/edit` — order already picked up (status ≥ 200):**

```json
{
  "status": 400,
  "error": true,
  "message": "Cannot edit order that has already been picked up",
  "data": null
}
```

**`POST /v2/order/edit` — order not found:**

```json
{
  "status": 404,
  "error": true,
  "message": "Order does not exist",
  "data": null
}
```

---

### 16.12 Update Order Status — All `TYPE` Variants

**`POST /v2/order/UpdateOrder` — `TYPE: 1` approve:**

```json
{
  "status": 200,
  "error": false,
  "message": "Duyệt đơn hàng thành công",
  "data": null
}
```

**`POST /v2/order/UpdateOrder` — `TYPE: 2` approve return:**

```json
{
  "status": 200,
  "error": false,
  "message": "Duyệt hoàn hàng thành công",
  "data": null
}
```

**`POST /v2/order/UpdateOrder` — `TYPE: 3` continue delivery:**

```json
{
  "status": 200,
  "error": false,
  "message": "Tiếp tục giao hàng thành công",
  "data": null
}
```

**`POST /v2/order/UpdateOrder` — `TYPE: 4` cancel order:**

```json
{
  "status": 200,
  "error": false,
  "message": "Hủy đơn hàng thành công",
  "data": null
}
```

**`POST /v2/order/UpdateOrder` — `TYPE: 4` but order already shipped:**

```json
{
  "status": 400,
  "error": true,
  "message": "Cannot cancel order that has been picked up",
  "data": null
}
```

**`POST /v2/order/UpdateOrder` — `TYPE: 5` delete cancelled order:**

```json
{
  "status": 200,
  "error": false,
  "message": "Xóa đơn hàng thành công",
  "data": null
}
```

**`POST /v2/order/UpdateOrder` — order not found:**

```json
{
  "status": 404,
  "error": true,
  "message": "Order does not exist",
  "data": null
}
```

---

### 16.13 Print Shipping Label

**`POST /v2/order/printing-code` — single order:**

```json
{
  "status": 200,
  "error": false,
  "message": "ISJDgZ3NSiYMtPUk7vTzQK8ZWUDexvvDKIclc0NplOU=",
  "data": null
}
```

**`POST /v2/order/printing-code` — batch (up to 100 orders):**

```json
{
  "status": 200,
  "error": false,
  "message": "MOCK_PRINTCODE_BATCH_a8K4mP2nQ9xL3vR5tY7wB6cD1eF=",
  "data": null
}
```

**`POST /v2/order/printing-code` — exceeds 100 orders:**

```json
{
  "status": 400,
  "error": true,
  "message": "ORDER_ARRAY exceeds maximum of 100 orders",
  "data": null
}
```

**`POST /v2/order/printing-code` — invalid order number in array:**

```json
{
  "status": 400,
  "error": true,
  "message": "Order does not exist: INVALID_TRACKING_123",
  "data": null
}
```

---

### 16.14 Webhook — Realistic Status Progression for One Order

> Use these payloads in sequence in your webhook simulator. Each one should be POSTed to your admin's `/api/webhooks/viettelpost` endpoint with realistic delays between them.

**Step 1 — Status 103 (Post office dispatched):**

```json
{
  "DATA": {
    "ORDER_NUMBER": "15878180012",
    "ORDER_REFERENCE": "ARK-FWD-12345",
    "ORDER_STATUSDATE": "01/05/2026 09:15:22",
    "ORDER_STATUS": 103,
    "STATUS_NAME": "Bưu cục đã tiếp nhận đơn",
    "LOCATION_CURRENTLY": "HCM, Q12, Bưu cục Quận 12 - HCM, 0900000000, 700000, PHƯỜNG THẠNH XUÂN",
    "NOTE": "Đơn hàng đã được tiếp nhận tại bưu cục",
    "MONEY_COLLECTION": 0,
    "MONEY_FEECOD": 0,
    "MONEY_TOTALFEE": 15000,
    "MONEY_TOTAL": 16500,
    "MONEY_TOTALVAT": 1500,
    "EXPECTED_DELIVERY": "24 giờ",
    "PRODUCT_WEIGHT": 500,
    "ORDER_SERVICE": "VCN",
    "ORDER_SERVICE_ADD": null,
    "ORDER_PAYMENT": 1,
    "EXPECTED_DELIVERY_DATE": "02/05/2026 09:00:00",
    "DETAIL": [],
    "VOUCHER_VALUE": 0,
    "MONEY_COLLECTION_ORIGIN": null,
    "EMPLOYEE_NAME": null,
    "EMPLOYEE_PHONE": null,
    "IS_RETURNING": false,
    "POD": { "IMAGES": [] },
    "REASON_CODE": null,
    "RECEIVER_FULLNAME": "Nguyễn Văn A",
    "ORDER_NOTE": "Handle with care - medical kit",
    "GROUPADDRESS_ID": null
  },
  "TOKEN": "your-shared-secret"
}
```

**Step 2 — Status 104 (Postal worker assigned):**

```json
{
  "DATA": {
    "ORDER_NUMBER": "15878180012",
    "ORDER_REFERENCE": "ARK-FWD-12345",
    "ORDER_STATUSDATE": "01/05/2026 09:45:10",
    "ORDER_STATUS": 104,
    "STATUS_NAME": "Giao cho Bưu tá đi nhận",
    "LOCATION_CURRENTLY": "HCM, Q12, Bưu cục Quận 12",
    "NOTE": "Phân công bưu tá nhận hàng",
    "MONEY_COLLECTION": 0,
    "MONEY_FEECOD": 0,
    "MONEY_TOTALFEE": 15000,
    "MONEY_TOTAL": 16500,
    "MONEY_TOTALVAT": 1500,
    "EXPECTED_DELIVERY": "24 giờ",
    "PRODUCT_WEIGHT": 500,
    "ORDER_SERVICE": "VCN",
    "ORDER_PAYMENT": 1,
    "DETAIL": [],
    "EMPLOYEE_NAME": "Trần Văn B",
    "EMPLOYEE_PHONE": "84961234567",
    "IS_RETURNING": false,
    "POD": { "IMAGES": [] },
    "REASON_CODE": null,
    "RECEIVER_FULLNAME": "Nguyễn Văn A"
  },
  "TOKEN": "your-shared-secret"
}
```

**Step 3 — Status 200 (Picked up):**

```json
{
  "DATA": {
    "ORDER_NUMBER": "15878180012",
    "ORDER_REFERENCE": "ARK-FWD-12345",
    "ORDER_STATUSDATE": "01/05/2026 11:20:33",
    "ORDER_STATUS": 200,
    "STATUS_NAME": "Bưu tá lấy hàng thành công",
    "LOCATION_CURRENTLY": "HCM, Q12, Bưu cục Quận 12",
    "NOTE": "Đã lấy hàng thành công từ người gửi",
    "MONEY_COLLECTION": 0,
    "MONEY_FEECOD": 0,
    "MONEY_TOTALFEE": 15000,
    "MONEY_TOTAL": 16500,
    "MONEY_TOTALVAT": 1500,
    "PRODUCT_WEIGHT": 500,
    "ORDER_SERVICE": "VCN",
    "ORDER_PAYMENT": 1,
    "EMPLOYEE_NAME": "Trần Văn B",
    "EMPLOYEE_PHONE": "84961234567",
    "IS_RETURNING": false,
    "POD": { "IMAGES": [] },
    "REASON_CODE": null,
    "RECEIVER_FULLNAME": "Nguyễn Văn A"
  },
  "TOKEN": "your-shared-secret"
}
```

**Step 4 — Status 300 (Outgoing dispatch):**

```json
{
  "DATA": {
    "ORDER_NUMBER": "15878180012",
    "ORDER_REFERENCE": "ARK-FWD-12345",
    "ORDER_STATUSDATE": "01/05/2026 14:00:00",
    "ORDER_STATUS": 300,
    "STATUS_NAME": "Đóng chuyến đi",
    "LOCATION_CURRENTLY": "HCM, Trung tâm khai thác HCM",
    "NOTE": "Đóng chuyến đi tới bưu cục đích",
    "ORDER_SERVICE": "VCN",
    "ORDER_PAYMENT": 1,
    "IS_RETURNING": false,
    "POD": { "IMAGES": [] },
    "REASON_CODE": null,
    "RECEIVER_FULLNAME": "Nguyễn Văn A"
  },
  "TOKEN": "your-shared-secret"
}
```

**Step 5 — Status 400 (Incoming dispatch at destination):**

```json
{
  "DATA": {
    "ORDER_NUMBER": "15878180012",
    "ORDER_REFERENCE": "ARK-FWD-12345",
    "ORDER_STATUSDATE": "02/05/2026 06:30:00",
    "ORDER_STATUS": 400,
    "STATUS_NAME": "Nhận chuyến đến",
    "LOCATION_CURRENTLY": "HNI, Trung tâm khai thác HNI",
    "NOTE": "Nhận chuyến đến tại bưu cục đích",
    "ORDER_SERVICE": "VCN",
    "ORDER_PAYMENT": 1,
    "IS_RETURNING": false,
    "POD": { "IMAGES": [] },
    "REASON_CODE": null,
    "RECEIVER_FULLNAME": "Nguyễn Văn A"
  },
  "TOKEN": "your-shared-secret"
}
```

**Step 6 — Status 500 (Out for delivery):**

```json
{
  "DATA": {
    "ORDER_NUMBER": "15878180012",
    "ORDER_REFERENCE": "ARK-FWD-12345",
    "ORDER_STATUSDATE": "02/05/2026 08:15:00",
    "ORDER_STATUS": 500,
    "STATUS_NAME": "Giao bưu tá đi giao",
    "LOCATION_CURRENTLY": "HNI, Bưu cục Cầu Giấy - HNI",
    "NOTE": "Phân công bưu tá đi giao hàng",
    "ORDER_SERVICE": "VCN",
    "ORDER_PAYMENT": 1,
    "EMPLOYEE_NAME": "Lê Văn C",
    "EMPLOYEE_PHONE": "84967654321",
    "IS_RETURNING": false,
    "POD": { "IMAGES": [] },
    "REASON_CODE": null,
    "RECEIVER_FULLNAME": "Nguyễn Văn A"
  },
  "TOKEN": "your-shared-secret"
}
```

**Step 7 — Status 501 (Delivered ✅):**

```json
{
  "DATA": {
    "ORDER_NUMBER": "15878180012",
    "ORDER_REFERENCE": "ARK-FWD-12345",
    "ORDER_STATUSDATE": "02/05/2026 10:42:18",
    "ORDER_STATUS": 501,
    "STATUS_NAME": "Phát thành công",
    "LOCATION_CURRENTLY": "HNI, Bưu cục Cầu Giấy",
    "NOTE": "Đã giao hàng thành công cho người nhận",
    "MONEY_COLLECTION": 0,
    "MONEY_FEECOD": 0,
    "MONEY_TOTALFEE": 15000,
    "MONEY_TOTAL": 16500,
    "MONEY_TOTALVAT": 1500,
    "PRODUCT_WEIGHT": 500,
    "ORDER_SERVICE": "VCN",
    "ORDER_PAYMENT": 1,
    "DETAIL": [],
    "EMPLOYEE_NAME": "Lê Văn C",
    "EMPLOYEE_PHONE": "84967654321",
    "IS_RETURNING": false,
    "POD": {
      "IMAGES": [
        "https://s3user10106.s3.cloudstorage.com.vn/pod/15878180012_signature.jpg",
        "https://s3user10106.s3.cloudstorage.com.vn/pod/15878180012_package.jpg"
      ]
    },
    "REASON_CODE": null,
    "RECEIVER_FULLNAME": "Nguyễn Văn A"
  },
  "TOKEN": "your-shared-secret"
}
```

---

### 16.15 Webhook — Failure Scenario Examples

**Failed delivery — recipient not home (status 506, reason 36):**

```json
{
  "DATA": {
    "ORDER_NUMBER": "15878180099",
    "ORDER_REFERENCE": "ARK-FWD-99999",
    "ORDER_STATUSDATE": "02/05/2026 11:00:00",
    "ORDER_STATUS": 506,
    "STATUS_NAME": "Phát không thành công",
    "LOCATION_CURRENTLY": "HNI, Bưu cục Cầu Giấy",
    "NOTE": "Người nhận không liên lạc được, sẽ giao lại",
    "ORDER_SERVICE": "VCN",
    "ORDER_PAYMENT": 1,
    "EMPLOYEE_NAME": "Lê Văn C",
    "EMPLOYEE_PHONE": "84967654321",
    "IS_RETURNING": false,
    "POD": { "IMAGES": [] },
    "REASON_CODE": "36",
    "RECEIVER_FULLNAME": "Nguyễn Văn A"
  },
  "TOKEN": "your-shared-secret"
}
```

**Customer-initiated cancellation (status 107):**

```json
{
  "DATA": {
    "ORDER_NUMBER": "15878180099",
    "ORDER_REFERENCE": "ARK-FWD-99999",
    "ORDER_STATUSDATE": "01/05/2026 15:30:00",
    "ORDER_STATUS": 107,
    "STATUS_NAME": "Đối tác yêu cầu hủy",
    "LOCATION_CURRENTLY": "HCM, Q12, Bưu cục Quận 12",
    "NOTE": "Customer cancelled order via admin dashboard",
    "ORDER_SERVICE": "VCN",
    "ORDER_PAYMENT": 1,
    "IS_RETURNING": false,
    "POD": { "IMAGES": [] },
    "REASON_CODE": null,
    "RECEIVER_FULLNAME": "Nguyễn Văn A"
  },
  "TOKEN": "your-shared-secret"
}
```

**Returned to sender (status 504):**

```json
{
  "DATA": {
    "ORDER_NUMBER": "15878180099",
    "ORDER_REFERENCE": "ARK-FWD-99999",
    "ORDER_STATUSDATE": "05/05/2026 14:00:00",
    "ORDER_STATUS": 504,
    "STATUS_NAME": "Hoàn thành công - Hoàn về người gửi",
    "LOCATION_CURRENTLY": "HCM, Q12, Bưu cục Quận 12",
    "NOTE": "Hoàn hàng về người gửi sau 3 lần giao không thành công",
    "ORDER_SERVICE": "VCN",
    "ORDER_PAYMENT": 1,
    "IS_RETURNING": true,
    "POD": { "IMAGES": [] },
    "REASON_CODE": "47",
    "RECEIVER_FULLNAME": "Nguyễn Văn A"
  },
  "TOKEN": "your-shared-secret"
}
```

**Sample destroyed at customer request (status 503) — reverse leg:**

```json
{
  "DATA": {
    "ORDER_NUMBER": "15878180099",
    "ORDER_REFERENCE": "ARK-REV-99999",
    "ORDER_STATUSDATE": "03/05/2026 10:00:00",
    "ORDER_STATUS": 503,
    "STATUS_NAME": "Hủy theo yêu cầu khách hàng",
    "LOCATION_CURRENTLY": "HNI, Bưu cục Cầu Giấy",
    "NOTE": "Customer cancelled sample pickup",
    "ORDER_SERVICE": "VCN",
    "ORDER_PAYMENT": 1,
    "IS_RETURNING": false,
    "POD": { "IMAGES": [] },
    "REASON_CODE": "30",
    "RECEIVER_FULLNAME": "AllRangeKit Lab"
  },
  "TOKEN": "your-shared-secret"
}
```

---

### 16.16 Quick Seed JSON for Your Mock

Drop these into `src/data/` as starter seed files:

**`src/data/services.json`** — main services:

```json
[
  { "code": "PHS",  "name": "Nội tỉnh tiết kiệm",      "intra_province": true,  "kpi_hours": 24, "base_fee": 16500 },
  { "code": "VCN",  "name": "Chuyển phát nhanh",       "intra_province": false, "kpi_hours": 12, "base_fee": 26400 },
  { "code": "VHT",  "name": "Tiết kiệm",               "intra_province": false, "kpi_hours": 48, "base_fee": 14700 },
  { "code": "LCOD", "name": "Chuyển phát COD",         "intra_province": false, "kpi_hours": 24, "base_fee": 31200 },
  { "code": "EMS",  "name": "EMS quốc tế",             "intra_province": false, "kpi_hours": 96, "base_fee": 250000 }
]
```

**`src/data/extra-services.json`**:

```json
[
  { "code": "GBP", "name": "Báo phát",                "description": "Notify sender on delivery" },
  { "code": "XMG", "name": "Thu tiền xem hàng",       "description": "Allow recipient to inspect before paying" },
  { "code": "GGD", "name": "Giao tại điểm giao dịch", "description": "Deliver to post office for pickup" },
  { "code": "GNG", "name": "Giao nguyên gốc",         "description": "Original goods unchanged" }
]
```

**`src/data/test-orders.json`** — pre-seeded orders for development:

```json
[
  {
    "vtp_order_number": "15878180001",
    "partner_reference": "ARK-FWD-DEMO-1",
    "current_status": 103,
    "leg": "forward",
    "sender": "AllRangeKit Warehouse",
    "receiver": "Demo Customer 1",
    "created_at": "2026-05-01T09:00:00+07:00"
  },
  {
    "vtp_order_number": "15878180002",
    "partner_reference": "ARK-REV-DEMO-1",
    "current_status": 200,
    "leg": "reverse",
    "sender": "Demo Customer 1",
    "receiver": "AllRangeKit Lab",
    "created_at": "2026-05-01T10:00:00+07:00"
  },
  {
    "vtp_order_number": "15878180003",
    "partner_reference": "ARK-FWD-DEMO-2",
    "current_status": 501,
    "leg": "forward",
    "sender": "AllRangeKit Warehouse",
    "receiver": "Demo Customer 2",
    "created_at": "2026-04-29T08:00:00+07:00"
  },
  {
    "vtp_order_number": "15878180004",
    "partner_reference": "ARK-FWD-DEMO-3",
    "current_status": 506,
    "leg": "forward",
    "sender": "AllRangeKit Warehouse",
    "receiver": "Demo Customer 3",
    "reason_code": "36",
    "created_at": "2026-04-30T08:00:00+07:00"
  }
]
```

---

**End of spec.** Sections 3–11 = endpoint contracts. Sections 12–14 = reference tables. Section 15 = build playbook. Section 16 = seed data + dummy responses for every endpoint.
