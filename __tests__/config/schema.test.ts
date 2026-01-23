import { describe, expect, test } from "bun:test";
import {
	type ConfigFile,
	ConfigFileSchema,
	DEFAULT_CONFIG_FILE,
	type ErrorMode,
	ErrorModeSchema,
	parseConfigFile,
	type PipelineConfig,
	PipelineConfigSchema,
	type StoryConfig,
	StoryConfigSchema,
} from "@/config/schema";
import { OrchestratorError } from "@/errors";

describe("ErrorModeSchema", () => {
	test("accepts valid error modes", () => {
		expect(ErrorModeSchema.parse("abort")).toBe("abort");
		expect(ErrorModeSchema.parse("retry")).toBe("retry");
		expect(ErrorModeSchema.parse("skip")).toBe("skip");
	});

	test("rejects invalid error modes", () => {
		expect(() => ErrorModeSchema.parse("invalid")).toThrow();
		expect(() => ErrorModeSchema.parse("")).toThrow();
		expect(() => ErrorModeSchema.parse(123)).toThrow();
		expect(() => ErrorModeSchema.parse(null)).toThrow();
	});

	test("safeParse returns success for valid values", () => {
		const result = ErrorModeSchema.safeParse("abort");
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data).toBe("abort");
		}
	});

	test("safeParse returns error for invalid values", () => {
		const result = ErrorModeSchema.safeParse("invalid");
		expect(result.success).toBe(false);
	});
});

describe("PipelineConfigSchema", () => {
	test("accepts valid complete config", () => {
		const config = {
			epicNumber: 1,
			verbose: true,
			onError: "abort",
			fromStory: "1-1",
			withEpicPrep: true,
		};
		const result = PipelineConfigSchema.safeParse(config);
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.epicNumber).toBe(1);
			expect(result.data.verbose).toBe(true);
			expect(result.data.onError).toBe("abort");
			expect(result.data.fromStory).toBe("1-1");
			expect(result.data.withEpicPrep).toBe(true);
		}
	});

	test("applies defaults for optional fields", () => {
		const config = { epicNumber: 1 };
		const result = PipelineConfigSchema.parse(config);
		expect(result.verbose).toBe(false);
		expect(result.onError).toBe("abort");
		expect(result.fromStory).toBeUndefined();
		expect(result.withEpicPrep).toBeUndefined();
	});

	test("validates epicNumber is positive integer", () => {
		// Valid positive integers
		expect(PipelineConfigSchema.safeParse({ epicNumber: 1 }).success).toBe(
			true,
		);
		expect(PipelineConfigSchema.safeParse({ epicNumber: 100 }).success).toBe(
			true,
		);

		// Invalid: zero
		expect(PipelineConfigSchema.safeParse({ epicNumber: 0 }).success).toBe(
			false,
		);

		// Invalid: negative
		expect(PipelineConfigSchema.safeParse({ epicNumber: -1 }).success).toBe(
			false,
		);

		// Invalid: float
		expect(PipelineConfigSchema.safeParse({ epicNumber: 1.5 }).success).toBe(
			false,
		);
	});

	test("validates onError enum values", () => {
		expect(
			PipelineConfigSchema.safeParse({ epicNumber: 1, onError: "abort" })
				.success,
		).toBe(true);
		expect(
			PipelineConfigSchema.safeParse({ epicNumber: 1, onError: "retry" })
				.success,
		).toBe(true);
		expect(
			PipelineConfigSchema.safeParse({ epicNumber: 1, onError: "skip" })
				.success,
		).toBe(true);
		expect(
			PipelineConfigSchema.safeParse({ epicNumber: 1, onError: "invalid" })
				.success,
		).toBe(false);
	});

	test("rejects invalid config missing epicNumber", () => {
		const result = PipelineConfigSchema.safeParse({});
		expect(result.success).toBe(false);
	});

	test("rejects config with wrong types", () => {
		expect(PipelineConfigSchema.safeParse({ epicNumber: "one" }).success).toBe(
			false,
		);
		expect(
			PipelineConfigSchema.safeParse({ epicNumber: 1, verbose: "yes" }).success,
		).toBe(false);
		expect(
			PipelineConfigSchema.safeParse({ epicNumber: 1, fromStory: 123 }).success,
		).toBe(false);
	});
});

describe("StoryConfigSchema", () => {
	test("accepts valid story config", () => {
		const config = {
			storyPath: "/path/to/story.md",
			skipTests: true,
		};
		const result = StoryConfigSchema.safeParse(config);
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.storyPath).toBe("/path/to/story.md");
			expect(result.data.skipTests).toBe(true);
		}
	});

	test("accepts empty config (all fields optional)", () => {
		const result = StoryConfigSchema.safeParse({});
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.storyPath).toBeUndefined();
			expect(result.data.skipTests).toBeUndefined();
		}
	});
});

describe("Type exports", () => {
	test("ErrorMode type is correctly inferred", () => {
		const mode: ErrorMode = "abort";
		expect(mode).toBe("abort");
	});

	test("PipelineConfig type is correctly inferred", () => {
		const config: PipelineConfig = {
			epicNumber: 1,
			verbose: false,
			onError: "abort",
		};
		expect(config.epicNumber).toBe(1);
	});

	test("StoryConfig type is correctly inferred", () => {
		const config: StoryConfig = {
			storyPath: "/test",
		};
		expect(config.storyPath).toBe("/test");
	});

	test("ConfigFile type is correctly inferred", () => {
		const config: ConfigFile = {
			epic: 1,
			fromStory: "1-3",
			verbose: true,
			onError: "retry",
			autoCommit: false,
			resume: true,
			useSDK: false,
			timeout: 60000,
			tui: false,
		};
		expect(config.epic).toBe(1);
	});
});

describe("ConfigFileSchema", () => {
	// Task 3.1: Test valid complete config parses successfully
	test("accepts valid complete config", () => {
		const config = {
			epic: 1,
			fromStory: "1-3",
			verbose: true,
			onError: "retry",
			autoCommit: false,
			resume: true,
		};
		const result = ConfigFileSchema.safeParse(config);
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.epic).toBe(1);
			expect(result.data.fromStory).toBe("1-3");
			expect(result.data.verbose).toBe(true);
			expect(result.data.onError).toBe("retry");
			expect(result.data.autoCommit).toBe(false);
			expect(result.data.resume).toBe(true);
		}
	});

	// Task 3.2: Test partial config merges with defaults correctly
	test("partial config merges with defaults correctly", () => {
		const config = { epic: 5, verbose: true };
		const result = ConfigFileSchema.safeParse(config);
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.epic).toBe(5);
			expect(result.data.verbose).toBe(true);
			expect(result.data.fromStory).toBeNull();
			expect(result.data.onError).toBe("abort");
			expect(result.data.autoCommit).toBe(true);
			expect(result.data.resume).toBe(false);
		}
	});

	// Task 3.3: Test empty object uses all defaults
	test("empty object uses all defaults", () => {
		const result = ConfigFileSchema.safeParse({});
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.epic).toBeNull();
			expect(result.data.fromStory).toBeNull();
			expect(result.data.verbose).toBe(false);
			expect(result.data.onError).toBe("abort");
			expect(result.data.autoCommit).toBe(true);
			expect(result.data.resume).toBe(false);
		}
	});

	// Task 3.4: Test epic: null is accepted (all epics mode)
	test("accepts epic: null for all epics mode", () => {
		const result = ConfigFileSchema.safeParse({ epic: null });
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.epic).toBeNull();
		}
	});

	// Task 3.5: Test epic: 1 is accepted (specific epic mode)
	test("accepts epic: 1 for specific epic mode", () => {
		const result = ConfigFileSchema.safeParse({ epic: 1 });
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.epic).toBe(1);
		}
	});

	// Task 3.6: Test invalid epic (string, negative, float) throws validation error
	test("rejects invalid epic values", () => {
		// string
		expect(ConfigFileSchema.safeParse({ epic: "one" }).success).toBe(false);
		// negative
		expect(ConfigFileSchema.safeParse({ epic: -1 }).success).toBe(false);
		// float
		expect(ConfigFileSchema.safeParse({ epic: 1.5 }).success).toBe(false);
		// zero
		expect(ConfigFileSchema.safeParse({ epic: 0 }).success).toBe(false);
	});

	// Task 3.7: Test invalid onError value throws validation error
	test("rejects invalid onError value", () => {
		expect(ConfigFileSchema.safeParse({ onError: "invalid" }).success).toBe(
			false,
		);
		expect(ConfigFileSchema.safeParse({ onError: "continue" }).success).toBe(
			false,
		);
		expect(ConfigFileSchema.safeParse({ onError: "" }).success).toBe(false);
	});

	// Task 3.8: Test invalid boolean values throw validation error
	test("rejects invalid boolean values", () => {
		expect(ConfigFileSchema.safeParse({ verbose: "yes" }).success).toBe(false);
		expect(ConfigFileSchema.safeParse({ autoCommit: 1 }).success).toBe(false);
		expect(ConfigFileSchema.safeParse({ resume: "false" }).success).toBe(false);
	});

	// Task 3.9: Test error message contains the failed field name
	test("error message contains the failed field name", () => {
		const result = ConfigFileSchema.safeParse({ epic: "invalid" });
		expect(result.success).toBe(false);
		if (!result.success) {
			const errorMessage = result.error.issues[0]?.path[0];
			expect(errorMessage).toBe("epic");
		}
	});

	// Test fromStory accepts string and null
	test("accepts fromStory as string or null", () => {
		expect(
			ConfigFileSchema.safeParse({ fromStory: "1-2-story" }).success,
		).toBe(true);
		expect(ConfigFileSchema.safeParse({ fromStory: null }).success).toBe(true);
	});

	// Test fromStory rejects invalid types
	test("rejects invalid fromStory types", () => {
		expect(ConfigFileSchema.safeParse({ fromStory: 123 }).success).toBe(false);
		expect(ConfigFileSchema.safeParse({ fromStory: true }).success).toBe(false);
	});

	// TUI field tests (Story 10-6)
	test("defaults tui to false when not provided", () => {
		const result = ConfigFileSchema.parse({});
		expect(result.tui).toBe(false);
	});

	test("accepts tui: true", () => {
		const result = ConfigFileSchema.parse({ tui: true });
		expect(result.tui).toBe(true);
	});

	test("accepts tui: false", () => {
		const result = ConfigFileSchema.parse({ tui: false });
		expect(result.tui).toBe(false);
	});

	test("rejects non-boolean tui value", () => {
		expect(ConfigFileSchema.safeParse({ tui: "yes" }).success).toBe(false);
		expect(ConfigFileSchema.safeParse({ tui: 1 }).success).toBe(false);
		expect(ConfigFileSchema.safeParse({ tui: null }).success).toBe(false);
	});
});

describe("DEFAULT_CONFIG_FILE", () => {
	test("matches schema defaults", () => {
		// Parse empty object to get schema defaults
		const schemaDefaults = ConfigFileSchema.parse({});

		// Verify DEFAULT_CONFIG_FILE matches schema defaults
		expect(schemaDefaults.epic).toBe(DEFAULT_CONFIG_FILE.epic);
		expect(schemaDefaults.fromStory).toBe(DEFAULT_CONFIG_FILE.fromStory);
		expect(schemaDefaults.verbose).toBe(DEFAULT_CONFIG_FILE.verbose);
		expect(schemaDefaults.onError).toBe(DEFAULT_CONFIG_FILE.onError);
		expect(schemaDefaults.autoCommit).toBe(DEFAULT_CONFIG_FILE.autoCommit);
		expect(schemaDefaults.resume).toBe(DEFAULT_CONFIG_FILE.resume);
		expect(schemaDefaults.tui).toBe(DEFAULT_CONFIG_FILE.tui);
	});

	test("includes tui: false as default value", () => {
		expect(DEFAULT_CONFIG_FILE.tui).toBe(false);
	});

	test("is a valid ConfigFile type", () => {
		const result = ConfigFileSchema.safeParse(DEFAULT_CONFIG_FILE);
		expect(result.success).toBe(true);
	});
});

describe("parseConfigFile", () => {
	test("returns parsed config for valid input", () => {
		const result = parseConfigFile({ epic: 1, verbose: true });
		expect(result.epic).toBe(1);
		expect(result.verbose).toBe(true);
		expect(result.fromStory).toBeNull();
		expect(result.onError).toBe("abort");
		expect(result.autoCommit).toBe(true);
		expect(result.resume).toBe(false);
	});

	test("returns all defaults for empty object", () => {
		const result = parseConfigFile({});
		expect(result).toEqual(DEFAULT_CONFIG_FILE);
	});

	test("throws OrchestratorError with CONFIG_INVALID for invalid input", () => {
		expect(() => parseConfigFile({ epic: "invalid" })).toThrow(OrchestratorError);
		try {
			parseConfigFile({ epic: "invalid" });
		} catch (error) {
			expect(error).toBeInstanceOf(OrchestratorError);
			const orchestratorError = error as InstanceType<typeof OrchestratorError>;
			expect(orchestratorError.code).toBe("CONFIG_INVALID");
		}
	});

	test("error message contains failed field name (AC7)", () => {
		try {
			parseConfigFile({ epic: -5 });
		} catch (error) {
			expect(error).toBeInstanceOf(OrchestratorError);
			const orchestratorError = error as InstanceType<typeof OrchestratorError>;
			expect(orchestratorError.message).toContain("epic");
			expect(orchestratorError.context?.field).toBe("epic");
		}
	});

	test("error context contains validation issues", () => {
		try {
			parseConfigFile({ onError: "invalid-mode" });
		} catch (error) {
			expect(error).toBeInstanceOf(OrchestratorError);
			const orchestratorError = error as InstanceType<typeof OrchestratorError>;
			expect(orchestratorError.context?.issues).toBeDefined();
			expect(Array.isArray(orchestratorError.context?.issues)).toBe(true);
		}
	});
});
