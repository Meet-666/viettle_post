import { Router } from "express";
import provincesV2 from "../data/provinces.v2.json";
import districtsV2 from "../data/districts.v2.json";
import wardsV2 from "../data/wards.v2.json";
import provincesV3 from "../data/provinces.v3.json";
import wardsV3 from "../data/wards.v3.json";
import { ok } from "../utils/envelope";

const router = Router();

router.get("/v2/categories/listProvince", (_req, res) => {
  res.json(ok(provincesV2));
});

router.get("/v2/categories/listDistrict", (req, res) => {
  const provinceIdRaw = req.query.provinceId;
  if (provinceIdRaw === undefined || provinceIdRaw === "") {
    return res.json(ok(districtsV2));
  }
  const provinceId = Number(provinceIdRaw);
  if (provinceId === -1) return res.json(ok(districtsV2));
  const filtered = districtsV2.filter((d) => d.PROVINCE_ID === provinceId);
  return res.json(ok(filtered));
});

router.get("/v2/categories/listWards", (req, res) => {
  const districtIdRaw = req.query.districtId;
  if (districtIdRaw === undefined || districtIdRaw === "") {
    return res.json(ok(wardsV2));
  }
  const districtId = Number(districtIdRaw);
  if (districtId === -1) return res.json(ok(wardsV2));
  const filtered = wardsV2.filter((w) => w.DISTRICT_ID === districtId);
  return res.json(ok(filtered));
});

router.get("/v3/categories/listProvinceNew", (_req, res) => {
  res.json(ok(provincesV3));
});

router.get("/v3/categories/listWardsNew", (req, res) => {
  const provinceIdRaw = req.query.provinceId;
  if (provinceIdRaw === undefined || provinceIdRaw === "") {
    return res.json(ok(wardsV3));
  }
  const provinceId = Number(provinceIdRaw);
  if (provinceId === -1) return res.json(ok(wardsV3));
  const filtered = wardsV3.filter((w) => w.PROVINCE_ID === provinceId);
  return res.json(ok(filtered));
});

export default router;
