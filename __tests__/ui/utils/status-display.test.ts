import { describe, test, expect } from "bun:test";
import { getStatusSymbol, getStatusColor } from "@/ui/utils/status-display";

describe("status-display", () => {
	describe("getStatusSymbol", () => {
		test("returns correct symbol for backlog status", () => {
			expect(getStatusSymbol("backlog")).toBe("○");
		});

		test("returns correct symbol for ready-for-dev status", () => {
			expect(getStatusSymbol("ready-for-dev")).toBe("○");
		});

		test("returns correct symbol for in-progress status", () => {
			expect(getStatusSymbol("in-progress")).toBe("⟳");
		});

		test("returns correct symbol for creating status (alias)", () => {
			expect(getStatusSymbol("creating")).toBe("⟳");
		});

		test("returns correct symbol for review status", () => {
			expect(getStatusSymbol("review")).toBe("◐");
		});

		test("returns correct symbol for done status", () => {
			expect(getStatusSymbol("done")).toBe("✓");
		});

		test("returns correct symbol for error status", () => {
			expect(getStatusSymbol("error")).toBe("✗");
		});

		test("returns backlog symbol for unknown status", () => {
			expect(getStatusSymbol("unknown-status")).toBe("○");
		});
	});

	describe("getStatusColor", () => {
		test("returns correct color for backlog status", () => {
			expect(getStatusColor("backlog")).toBe("gray");
		});

		test("returns correct color for ready-for-dev status", () => {
			expect(getStatusColor("ready-for-dev")).toBe("white");
		});

		test("returns correct color for in-progress status", () => {
			expect(getStatusColor("in-progress")).toBe("yellow");
		});

		test("returns correct color for creating status (alias)", () => {
			expect(getStatusColor("creating")).toBe("yellow");
		});

		test("returns correct color for review status", () => {
			expect(getStatusColor("review")).toBe("cyan");
		});

		test("returns correct color for done status", () => {
			expect(getStatusColor("done")).toBe("green");
		});

		test("returns correct color for error status", () => {
			expect(getStatusColor("error")).toBe("red");
		});

		test("returns backlog color for unknown status", () => {
			expect(getStatusColor("unknown-status")).toBe("gray");
		});
	});
});
