import { describe, test, expect } from "bun:test";
import { render } from "ink-testing-library";
import { StatusBar } from "@/ui/components/status-bar";

describe("StatusBar", () => {
	test("shows keyboard hints", () => {
		const { lastFrame } = render(<StatusBar isPaused={false} />);

		expect(lastFrame()).toContain("[P] Pause");
		expect(lastFrame()).toContain("[R] Resume");
		expect(lastFrame()).toContain("[Q] Quit");
	});

	test("shows PAUSED indicator when isPaused is true", () => {
		const { lastFrame } = render(<StatusBar isPaused={true} />);

		expect(lastFrame()).toContain("PAUSED");
	});

	test("hides PAUSED indicator when isPaused is false", () => {
		const { lastFrame } = render(<StatusBar isPaused={false} />);

		expect(lastFrame()).not.toContain("PAUSED");
	});
});
