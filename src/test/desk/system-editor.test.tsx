import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SystemEditor } from "@/components/desk/SystemEditor";
import type { ReportLine } from "@/lib/desk/report-spec";
vi.mock("@/lib/desk/use-back-layer", () => ({ useBackLayer: vi.fn() }));
afterEach(cleanup);
const lines: ReportLine[] = [
  { key: "INV_DEYE_8K_1P", name: "إنفرتر دايا 8 كيلو", category: "inverters", qty: 1, price: 100 },
  { key: "PV_SUNTECH_720", name: "ألواح سنتك 720 وات", category: "panels", qty: 11, price: 10 },
  { key: "wire", name: "كابل", category: "ac_cables", qty: 4, price: 2 },
];
describe("system editor controls", () => {
  it("cancel leaves source quantities unchanged and applies nothing", () => {
    const apply = vi.fn(), close = vi.fn();
    render(<SystemEditor lines={lines} onClose={close} onApply={apply} />);
    fireEvent.change(screen.getByLabelText("كمية كابل"), { target: { value: "9" } });
    fireEvent.click(screen.getByRole("button", { name: "إلغاء" }));
    expect(close).toHaveBeenCalledOnce();
    expect(apply).not.toHaveBeenCalled();
    expect(lines[2]?.qty).toBe(4);
  });
  it("allows normal quantity edits independently from string limits", () => {
    const apply = vi.fn();
    render(<SystemEditor lines={lines.map((l) => l.category === "panels" ? { ...l, qty: 2 } : l)} onClose={() => {}} onApply={apply} />);
    fireEvent.change(screen.getByLabelText("كمية كابل"), { target: { value: "7.5" } });
    fireEvent.click(screen.getByRole("button", { name: "تطبيق وتحديث الملف" }));
    expect(apply).toHaveBeenCalledOnce();
    expect((apply.mock.calls[0]?.[0] as ReportLine[]).find((l) => l.key === "wire")?.qty).toBe(7.5);
  });
  it("applies item additions, replacement, deletion and price changes only to this copy", () => {
    const apply = vi.fn();
    const available = [...lines, { key: "INV_DEYE_10K_1P", name: "إنفرتر دايا 10 كيلو", category: "inverters", qty: 1, price: 200 }, { key: "extra", name: "صندوق حماية", qty: 1, price: 20 }];
    render(<SystemEditor lines={lines} availableLines={available} onClose={() => {}} onApply={apply} />);
    fireEvent.change(screen.getByLabelText("استبدال إنفرتر دايا 8 كيلو"), { target: { value: "INV_DEYE_10K_1P" } });
    fireEvent.change(screen.getByLabelText("سعر إنفرتر دايا 10 كيلو"), { target: { value: "250" } });
    fireEvent.click(screen.getByRole("button", { name: "حذف كابل" }));
    fireEvent.change(screen.getByLabelText("الصنف المراد إضافته"), { target: { value: "extra" } });
    fireEvent.click(screen.getByRole("button", { name: "إضافة صنف" }));
    fireEvent.click(screen.getByRole("button", { name: "تطبيق وتحديث الملف" }));
    const result = apply.mock.calls[0]?.[0] as ReportLine[];
    expect(result.find((l) => l.key === "INV_DEYE_10K_1P")?.price).toBe(250);
    expect(result.find((l) => l.key === "extra")?.qty).toBe(1);
    expect(result.some((l) => l.key === "wire" || l.key === "INV_DEYE_8K_1P")).toBe(false);
    expect(lines[0]?.price).toBe(100);
  });
  it("preserves adopted strings for price/accessory changes and resets them when PV equipment changes", () => {
    const apply = vi.fn();
    const saved = [{ inverter: 1, mppt: 1, panels: 5 }, { inverter: 1, mppt: 2, panels: 6 }];
    const source = lines.map((l, i) => i === 0 ? { ...l, pvConnections: saved } : l);
    render(<SystemEditor lines={source} onClose={() => {}} onApply={apply} />);
    fireEvent.change(screen.getByLabelText("سعر كابل"), { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "تطبيق وتحديث الملف" }));
    expect((apply.mock.calls[0]?.[0] as ReportLine[])[0]?.pvConnections).toEqual(saved);
    fireEvent.change(screen.getByLabelText("كمية ألواح سنتك 720 وات"), { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "تطبيق وتحديث الملف" }));
    expect((apply.mock.calls[1]?.[0] as ReportLine[]).some((l) => l.pvConnections)).toBe(false);
  });
  it("shows adopted strings, permits changing their count and exact lengths", () => {
    const apply = vi.fn();
    const saved = [{ inverter: 1, mppt: 1, panels: 11 }];
    render(<SystemEditor mode="strings" lines={lines.map((l, i) => i === 0 ? { ...l, pvConnections: saved } : l)} onClose={() => {}} onApply={apply} />);
    expect((screen.getByLabelText("ألواح استرنق 1") as HTMLInputElement).value).toBe("11");
    fireEvent.change(screen.getByLabelText("عدد الاسترنقات"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("ألواح استرنق 1"), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText("ألواح استرنق 2"), { target: { value: "6" } });
    fireEvent.change(screen.getByLabelText("مدخل استرنق 2"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "عرض المخطط" }));
    expect(apply).toHaveBeenCalledOnce();
    expect((apply.mock.calls[0]?.[0] as ReportLine[])[0]?.pvConnections?.map((c) => c.panels)).toEqual([5, 6]);
  });
  it("keeps electrical warnings visible without blocking the draft diagram", () => {
    const apply = vi.fn();
    render(<SystemEditor mode="strings" lines={lines} onClose={() => {}} onApply={apply} />);
    fireEvent.change(screen.getByLabelText("عدد الاسترنقات"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("ألواح استرنق 1"), { target: { value: "11" } });
    // 11 modules exceed the DC power rating of this smaller inverter.
    cleanup();
    render(<SystemEditor mode="strings" lines={lines.map((l, i) => i === 0 ? { ...l, key: "INV_LIPOWER_1_6K", name: "إنفرتر 1.6 كيلو", pvConnections: [{ inverter: 1, mppt: 1, panels: 11 }] } : l)} onClose={() => {}} onApply={apply} />);
    expect(screen.getByRole("alert").textContent).toContain("تنبيه هندسي");
    fireEvent.click(screen.getByRole("button", { name: "عرض المخطط" }));
    expect(apply).toHaveBeenCalledOnce();
  });
  it("blocks inconsistent totals and invalid numeric quantities", () => {
    const apply = vi.fn();
    render(<SystemEditor mode="strings" lines={lines} onClose={() => {}} onApply={apply} />);
    fireEvent.change(screen.getByLabelText("ألواح استرنق 1"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "عرض المخطط" }));
    expect(apply).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("مجموع");
    cleanup();
    render(<SystemEditor lines={lines} onClose={() => {}} onApply={apply} />);
    fireEvent.change(screen.getByLabelText("كمية ألواح سنتك 720 وات"), { target: { value: "1.5" } });
    fireEvent.click(screen.getByRole("button", { name: "تطبيق وتحديث الملف" }));
    expect(apply).not.toHaveBeenCalled();
  });
});
