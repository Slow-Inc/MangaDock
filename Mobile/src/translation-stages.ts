export type StageInfo = { text: string; step: number; total: number };

const TOTAL = 5;

const STAGES: Record<string, StageInfo> = {
  started: { text: "ตรวจหาข้อความ", step: 1, total: TOTAL },
  detection: { text: "ตรวจหาข้อความ", step: 1, total: TOTAL },
  ocr: { text: "อ่านข้อความ", step: 2, total: TOTAL },
  textline_merge: { text: "อ่านข้อความ", step: 2, total: TOTAL },
  translating: { text: "แปลด้วย AI", step: 3, total: TOTAL },
  "mask-generation": { text: "ลบข้อความเดิม", step: 4, total: TOTAL },
  inpainting: { text: "ลบข้อความเดิม", step: 4, total: TOTAL },
  rendering: { text: "วาดข้อความแปล", step: 5, total: TOTAL },
};

export function stageLabel(stage?: string | null): StageInfo | null {
  if (!stage) return null;
  return STAGES[stage] ?? null;
}
