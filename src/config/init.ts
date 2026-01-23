import path from "node:path";
import { createInterface } from "node:readline";
import { OrchestratorError } from "@/errors";
import { log } from "@/logger";
import { DEFAULT_CONFIG_FILE } from "./schema";
import { CONFIG_FILE_NAME } from "./loader";

/**
 * Options for the initConfig function
 */
export interface InitOptions {
  /** Skip confirmation prompt when file exists */
  force?: boolean;
  /** Function to get current working directory (defaults to process.cwd) */
  cwd?: () => string;
  /** Injectable confirmation function for testing */
  confirmOverwrite?: () => Promise<boolean>;
}

/**
 * Result of the initConfig operation
 */
export interface InitResult {
  /** Whether the config file was created */
  created: boolean;
  /** Absolute path to the config file */
  path: string;
  /** Whether the operation was skipped due to user declining overwrite */
  skipped?: boolean;
}

/**
 * Prompts user for confirmation to overwrite existing file
 * @returns Promise<boolean> - true if user confirms, false otherwise
 */
async function promptConfirmOverwrite(): Promise<boolean> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question("File already exists. Overwrite? (y/N) ", (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === "y");
    });
  });
}

/**
 * Creates a config file with default values.
 * If file already exists, prompts for confirmation unless force=true.
 *
 * @param options - Configuration options
 * @returns Result with created status and file path
 */
export async function initConfig(options: InitOptions = {}): Promise<InitResult> {
  const getCwd = options.cwd ?? process.cwd;
  const configPath = path.join(getCwd(), CONFIG_FILE_NAME);
  const file = Bun.file(configPath);
  const exists = await file.exists();

  // Handle existing file
  if (exists && !options.force) {
    const confirmFn = options.confirmOverwrite ?? promptConfirmOverwrite;
    const shouldOverwrite = await confirmFn();

    if (!shouldOverwrite) {
      return {
        created: false,
        path: configPath,
        skipped: true,
      };
    }
  }

  // Generate content with 2-space indentation and trailing newline
  const content = `${JSON.stringify(DEFAULT_CONFIG_FILE, null, 2)}\n`;

  // Write file with error handling
  try {
    await Bun.write(configPath, content);
  } catch (error) {
    throw new OrchestratorError(
      "FILE_WRITE_ERROR",
      `Failed to write config file: ${configPath}`,
      {
        path: configPath,
        error: error instanceof Error ? error.message : String(error),
      },
    );
  }

  // Log success messages
  log.info("Created bmad-orchestrator.config.json");
  log.info(configPath);

  return {
    created: true,
    path: configPath,
  };
}
