import { describe, test, expect, spyOn, mock, beforeEach, afterEach } from "bun:test";
import type { Key } from "ink";
import * as ink from "ink";
import { createPipelineController } from "@/pipeline/control";
import { useKeyboard } from "@/ui/hooks/use-keyboard";

// Type for the ink useInput handler
type InputHandler = (input: string, key: Key) => void;

// Mock key object for tests
const mockKey: Key = {
	upArrow: false,
	downArrow: false,
	leftArrow: false,
	rightArrow: false,
	pageDown: false,
	pageUp: false,
	return: false,
	escape: false,
	ctrl: false,
	shift: false,
	tab: false,
	backspace: false,
	delete: false,
	meta: false,
	home: false,
	end: false,
};

describe("useKeyboard", () => {
	let mockUseInput: ReturnType<typeof spyOn>;

	beforeEach(() => {
		mockUseInput = spyOn(ink, "useInput");
	});

	afterEach(() => {
		mockUseInput.mockRestore();
	});

	describe("pause key (p)", () => {
		test("calls controller.pause() when 'p' is pressed", () => {
			const controller = createPipelineController();
			const onExit = mock(() => {});
			let capturedHandler: InputHandler | null = null;

			mockUseInput.mockImplementation((handler: InputHandler) => {
				capturedHandler = handler;
			});

			// Render hook (simulate calling it)
			useKeyboard({ controller, onExit });

			// Simulate 'p' key press
			if (capturedHandler) {
				(capturedHandler as InputHandler)("p", mockKey);
			}

			expect(controller.isPaused()).toBe(true);
		});

		test("does not throw when controller is undefined", () => {
			const onExit = mock(() => {});
			let capturedHandler: InputHandler | null = null;

			mockUseInput.mockImplementation((handler: InputHandler) => {
				capturedHandler = handler;
			});

			useKeyboard({ controller: undefined, onExit });

			// Should not throw when 'p' is pressed without controller
			expect(() => {
				if (capturedHandler) {
					(capturedHandler as InputHandler)("p", mockKey);
				}
			}).not.toThrow();
		});
	});

	describe("resume key (r)", () => {
		test("calls controller.resume() when 'r' is pressed", () => {
			const controller = createPipelineController();
			const onExit = mock(() => {});
			let capturedHandler: InputHandler | null = null;

			mockUseInput.mockImplementation((handler: InputHandler) => {
				capturedHandler = handler;
			});

			useKeyboard({ controller, onExit });

			// First pause
			controller.pause();
			expect(controller.isPaused()).toBe(true);

			// Simulate 'r' key press
			if (capturedHandler) {
				(capturedHandler as InputHandler)("r", mockKey);
			}

			expect(controller.isPaused()).toBe(false);
		});

		test("does not throw when controller is undefined", () => {
			const onExit = mock(() => {});
			let capturedHandler: InputHandler | null = null;

			mockUseInput.mockImplementation((handler: InputHandler) => {
				capturedHandler = handler;
			});

			useKeyboard({ controller: undefined, onExit });

			// Should not throw when 'r' is pressed without controller
			expect(() => {
				if (capturedHandler) {
					(capturedHandler as InputHandler)("r", mockKey);
				}
			}).not.toThrow();
		});
	});

	describe("quit key (q)", () => {
		test("calls onExit when 'q' is pressed", () => {
			const controller = createPipelineController();
			const onExit = mock(() => {});
			let capturedHandler: InputHandler | null = null;

			mockUseInput.mockImplementation((handler: InputHandler) => {
				capturedHandler = handler;
			});

			useKeyboard({ controller, onExit });

			// Simulate 'q' key press
			if (capturedHandler) {
				(capturedHandler as InputHandler)("q", mockKey);
			}

			expect(onExit).toHaveBeenCalled();
		});

		test("calls onExit even when controller is undefined", () => {
			const onExit = mock(() => {});
			let capturedHandler: InputHandler | null = null;

			mockUseInput.mockImplementation((handler: InputHandler) => {
				capturedHandler = handler;
			});

			useKeyboard({ controller: undefined, onExit });

			// Simulate 'q' key press
			if (capturedHandler) {
				(capturedHandler as InputHandler)("q", mockKey);
			}

			expect(onExit).toHaveBeenCalled();
		});
	});

	describe("other keys", () => {
		test("ignores unrecognized keys", () => {
			const controller = createPipelineController();
			const onExit = mock(() => {});
			let capturedHandler: InputHandler | null = null;

			mockUseInput.mockImplementation((handler: InputHandler) => {
				capturedHandler = handler;
			});

			useKeyboard({ controller, onExit });

			// Simulate various keys
			if (capturedHandler) {
				(capturedHandler as InputHandler)("a", mockKey);
				(capturedHandler as InputHandler)("x", mockKey);
				(capturedHandler as InputHandler)("1", mockKey);
				(capturedHandler as InputHandler)(" ", mockKey);
			}

			// State should not change
			expect(controller.isPaused()).toBe(false);
			expect(onExit).not.toHaveBeenCalled();
		});
	});

	describe("key combinations", () => {
		test("handles pause -> resume cycle", () => {
			const controller = createPipelineController();
			const onExit = mock(() => {});
			let capturedHandler: InputHandler | null = null;

			mockUseInput.mockImplementation((handler: InputHandler) => {
				capturedHandler = handler;
			});

			useKeyboard({ controller, onExit });

			if (capturedHandler) {
				// Initial state: not paused
				expect(controller.isPaused()).toBe(false);

				// Pause
				(capturedHandler as InputHandler)("p", mockKey);
				expect(controller.isPaused()).toBe(true);

				// Resume
				(capturedHandler as InputHandler)("r", mockKey);
				expect(controller.isPaused()).toBe(false);

				// Pause again
				(capturedHandler as InputHandler)("p", mockKey);
				expect(controller.isPaused()).toBe(true);
			}
		});

		test("quit can be pressed while paused", () => {
			const controller = createPipelineController();
			const onExit = mock(() => {});
			let capturedHandler: InputHandler | null = null;

			mockUseInput.mockImplementation((handler: InputHandler) => {
				capturedHandler = handler;
			});

			useKeyboard({ controller, onExit });

			if (capturedHandler) {
				// Pause first
				(capturedHandler as InputHandler)("p", mockKey);
				expect(controller.isPaused()).toBe(true);

				// Quit while paused
				(capturedHandler as InputHandler)("q", mockKey);
				expect(onExit).toHaveBeenCalled();
			}
		});
	});

	describe("useInput integration", () => {
		test("calls useInput from ink", () => {
			const controller = createPipelineController();
			const onExit = mock(() => {});

			mockUseInput.mockImplementation(() => {});

			useKeyboard({ controller, onExit });

			expect(mockUseInput).toHaveBeenCalled();
		});
	});
});
