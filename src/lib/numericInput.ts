/** 数字输入框的纯逻辑：清洗输入文本、格式化显示值（不依赖 React，便于测试） */

export interface NumericOptions {
  /** 整数部分最多几位（默认 9 位，到亿级） */
  maxIntDigits?: number;
  /** 小数最多几位（默认 2 位） */
  maxDecimals?: number;
  /** 是否允许末尾输入中文/简写单位：w / 万（×10000）、k / 千（×1000） */
  allowUnit?: boolean;
}

const FULL_WIDTH_DIGIT = /[０-９]/g;
const UNIT_RE = /[wW万kK千]/;

/**
 * 把用户输入 / 粘贴的文本清洗成「数字 + 至多一个小数点（+ 可选单位后缀）」：
 * 全角数字和句点转半角，去掉千分位逗号、空格、¥、% 等，多余的小数点和超长位数直接丢弃，
 * 前导零收成一个（"007" → "7"，"0.5" 保留）。
 * 开启 allowUnit 时，保留一个末尾单位（w/W/万/k/K/千），方便输入 "2.5w"、"3万"、"25k"。
 */
export function sanitizeNumeric(raw: string, { maxIntDigits = 9, maxDecimals = 2, allowUnit = false }: NumericOptions = {}): string {
  const normalized = raw
    .replace(FULL_WIDTH_DIGIT, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0))
    .replace(/[ｗＷ]/g, "w")
    .replace(/[ｋＫ]/g, "k")
    .replace(/[．。]/g, ".");
  const unitMatch = allowUnit ? normalized.match(UNIT_RE) : null;
  const unit = unitMatch ? unitMatch[0].toLowerCase() : "";
  const numPart = unitMatch ? normalized.slice(0, unitMatch.index) : normalized;
  const s = numPart.replace(/[^\d.]/g, "");
  const dot = s.indexOf(".");
  let int = dot === -1 ? s : s.slice(0, dot);
  let dec = dot === -1 ? "" : s.slice(dot + 1).replace(/\./g, "");
  int = int.replace(/^0+(?=\d)/, "").slice(0, maxIntDigits);
  dec = dec.slice(0, maxDecimals);
  const formatted = dot === -1 || maxDecimals === 0 ? int : `${int || "0"}.${dec}`;
  if (!formatted) return "";
  return unit ? `${formatted}${unit}` : formatted;
}

/** 文本 → 数值（支持 w/万 = ×10000，k/千 = ×1000）；空串或只有小数点时返回 undefined */
export function parseNumeric(text: string): number | undefined {
  if (text === "" || text === ".") return undefined;
  const m = text.match(/^(\d+(?:\.\d*)?|\.\d+)([wW万kK千])?$/);
  if (!m) return undefined;
  const base = Number(m[1]);
  if (!Number.isFinite(base)) return undefined;
  const u = m[2]?.toLowerCase();
  const mult = u === "w" || u === "万" ? 10000 : u === "k" || u === "千" ? 1000 : 1;
  return Math.round(base * mult * 100) / 100;
}

/** 数值 → 输入框里显示的文本（不用科学计数法，最多 2 位小数，去掉末尾的 0） */
export function formatNumeric(value: number | undefined, maxDecimals = 2): string {
  if (value === undefined || !Number.isFinite(value)) return "";
  const f = 10 ** maxDecimals;
  const rounded = Math.round(value * f) / f;
  return rounded.toFixed(maxDecimals).replace(/\.?0+$/, "");
}

/** 夹到 [min, max] 区间（没给的边界不限制） */
export function clampNumber(v: number, min?: number, max?: number): number {
  let n = v;
  if (min !== undefined && n < min) n = min;
  if (max !== undefined && n > max) n = max;
  return n;
}
