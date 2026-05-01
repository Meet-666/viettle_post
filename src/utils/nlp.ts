import provincesV2 from "../data/provinces.v2.json";
import districtsV2 from "../data/districts.v2.json";
import wardsV2 from "../data/wards.v2.json";

type ProvinceV2 = (typeof provincesV2)[number];
type DistrictV2 = (typeof districtsV2)[number];
type WardV2 = (typeof wardsV2)[number];

export type ResolvedAddress = {
  PROVINCE_ID: number;
  DISTRICT_ID: number;
  WARD_ID: number;
  ADDRESS: string;
};

const stripDiacritics = (input: string) =>
  input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const FALLBACK: ResolvedAddress = {
  PROVINCE_ID: 1,
  DISTRICT_ID: 12,
  WARD_ID: 49876,
  ADDRESS: "P.Đại Mỗ - Q.Nam Từ Liêm - TP.Hà Nội",
};

const findByName = <T extends { [k: string]: unknown }>(
  rows: T[],
  field: string,
  haystack: string,
): T | undefined => {
  const flatHaystack = stripDiacritics(haystack);
  let best: T | undefined;
  let bestLen = 0;
  for (const row of rows) {
    const name = String(row[field] ?? "");
    if (!name) continue;
    const flatName = stripDiacritics(name).replace(/^(phường|xã|thị trấn|quận|huyện|tp\.?|tỉnh|thành phố)\s+/i, "");
    if (!flatName) continue;
    if (flatHaystack.includes(flatName) && flatName.length > bestLen) {
      best = row;
      bestLen = flatName.length;
    }
  }
  return best;
};

export const resolveAddress = (raw: string | undefined): ResolvedAddress => {
  if (!raw || raw.trim().length < 3) {
    return { ...FALLBACK };
  }

  const province = findByName<ProvinceV2>(provincesV2, "PROVINCE_NAME", raw);
  const district = province
    ? findByName<DistrictV2>(
        districtsV2.filter(
          (d) => (d as DistrictV2).PROVINCE_ID === province.PROVINCE_ID && d.DISTRICT_VALUE !== "NEW",
        ) as DistrictV2[],
        "DISTRICT_NAME",
        raw,
      )
    : findByName<DistrictV2>(districtsV2.filter((d) => d.DISTRICT_VALUE !== "NEW") as DistrictV2[], "DISTRICT_NAME", raw);
  const ward = district
    ? findByName<WardV2>(
        wardsV2.filter((w) => (w as WardV2).DISTRICT_ID === district.DISTRICT_ID) as WardV2[],
        "WARDS_NAME",
        raw,
      )
    : findByName<WardV2>(wardsV2 as WardV2[], "WARDS_NAME", raw);

  if (!province && !district && !ward) {
    return { ...FALLBACK, ADDRESS: raw };
  }

  const resolvedProvince = province ?? provincesV2.find((p) => p.PROVINCE_ID === FALLBACK.PROVINCE_ID)!;
  const resolvedDistrict =
    district ??
    (districtsV2.find(
      (d) => d.PROVINCE_ID === resolvedProvince.PROVINCE_ID && d.DISTRICT_VALUE !== "NEW",
    ) as DistrictV2 | undefined) ??
    districtsV2[0];
  const resolvedWard =
    ward ??
    (wardsV2.find((w) => w.DISTRICT_ID === resolvedDistrict.DISTRICT_ID) as WardV2 | undefined) ??
    wardsV2[0];

  const addressLine = [
    `P.${(resolvedWard.WARDS_NAME || "")
      .replace(/^PHƯỜNG\s+/i, "")
      .replace(/^XÃ\s+/i, "")
      .replace(/^THỊ TRẤN\s+/i, "")}`,
    `Q.${(resolvedDistrict.DISTRICT_NAME || "")
      .replace(/^QUẬN\s+/i, "")
      .replace(/^HUYỆN\s+/i, "")
      .replace(/^TP\.?\s*/i, "")}`,
    `TP.${resolvedProvince.PROVINCE_NAME}`,
  ].join(" - ");

  return {
    PROVINCE_ID: resolvedProvince.PROVINCE_ID,
    DISTRICT_ID: resolvedDistrict.DISTRICT_ID,
    WARD_ID: resolvedWard.WARDS_ID,
    ADDRESS: addressLine,
  };
};
