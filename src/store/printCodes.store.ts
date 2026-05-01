import { mkdirSync, readFileSync, writeFileSync, existsSync } from "fs";
import path from "path";

export type PrintCodeRecord = {
  code: string;
  expiryTime: number;
  orderArray: string[];
  createdAt: string;
};

const DATA_DIR = path.resolve(process.cwd(), "src", "data");
const FILE = path.join(DATA_DIR, "printCodes.json");

const ensureFile = () => {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  if (!existsSync(FILE)) writeFileSync(FILE, "[]", "utf-8");
};

const readAll = (): PrintCodeRecord[] => {
  ensureFile();
  try {
    return JSON.parse(readFileSync(FILE, "utf-8")) as PrintCodeRecord[];
  } catch {
    return [];
  }
};

const writeAll = (records: PrintCodeRecord[]) => {
  ensureFile();
  writeFileSync(FILE, JSON.stringify(records, null, 2), "utf-8");
};

export const printCodesStore = {
  list: readAll,
  insert(record: PrintCodeRecord) {
    const all = readAll();
    all.push(record);
    writeAll(all);
    return record;
  },
  find(code: string) {
    return readAll().find((r) => r.code === code);
  },
};
