import services from "../data/services.json";
import { vtpError } from "../utils/errors";

export type ServiceRow = (typeof services)[number];

export const PRODUCT_TYPES = new Set(["TH", "HH"]);

export const SERVICES = services as ServiceRow[];

const KPI_BY_SERVICE: Record<string, number> = {
  VCN: 24,
  VHT: 48,
  PHS: 24,
  LCOD: 24,
  EMS: 168,
};

export type PriceBreakdown = {
  MONEY_TOTAL_OLD: number;
  MONEY_TOTAL: number;
  MONEY_TOTAL_FEE: number;
  MONEY_FEE: number;
  MONEY_COLLECTION_FEE: number;
  MONEY_OTHER_FEE: number;
  MONEY_VAS: number;
  MONEY_VAT: number;
  KPI_HT: number;
  EXCHANGE_WEIGHT: number;
};

export const findService = (code: string | undefined): ServiceRow | undefined =>
  SERVICES.find((s) => s.MA_DV_CHINH === code);

export const calculatePrice = (orderService: string | undefined): PriceBreakdown => {
  const service = findService(orderService);
  if (!service) {
    throw vtpError(9);
  }

  const total = service.GIA_CUOC;
  const vat = Math.floor(total * 0.1);
  const fee = total - vat;

  return {
    MONEY_TOTAL_OLD: total,
    MONEY_TOTAL: total,
    MONEY_TOTAL_FEE: fee,
    MONEY_FEE: 0,
    MONEY_COLLECTION_FEE: 0,
    MONEY_OTHER_FEE: 0,
    MONEY_VAS: 0,
    MONEY_VAT: vat,
    KPI_HT: KPI_BY_SERVICE[service.MA_DV_CHINH] ?? 48,
    EXCHANGE_WEIGHT: service.EXCHANGE_WEIGHT,
  };
};

export const validateProductType = (productType: unknown) => {
  if (!productType || typeof productType !== "string" || !PRODUCT_TYPES.has(productType)) {
    throw vtpError(11);
  }
};

export const filterServicesByType = (type: number): ServiceRow[] => {
  if (type === 0) return SERVICES.filter((s) => s.INTERNATIONAL);
  return SERVICES.filter((s) => !s.INTERNATIONAL);
};

export type PublicServiceRow = {
  MA_DV_CHINH: string;
  TEN_DICHVU: string;
  GIA_CUOC: number;
  THOI_GIAN: string;
  EXCHANGE_WEIGHT: number;
  EXTRA_SERVICE: ServiceRow["EXTRA_SERVICE"];
};

const stripExchangeWeight = (rows: ServiceRow[]): PublicServiceRow[] =>
  rows.map((row) => ({
    MA_DV_CHINH: row.MA_DV_CHINH,
    TEN_DICHVU: row.TEN_DICHVU,
    GIA_CUOC: row.GIA_CUOC,
    THOI_GIAN: row.THOI_GIAN,
    EXCHANGE_WEIGHT: row.EXCHANGE_WEIGHT,
    EXTRA_SERVICE: row.EXTRA_SERVICE,
  }));

export const buildServiceList = (type: number): PublicServiceRow[] =>
  stripExchangeWeight(filterServicesByType(type));
