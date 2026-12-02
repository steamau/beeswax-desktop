import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The one place the server's version comes from: package.json, which ships in the
// .mcpb next to dist/. `npm run release` bumps it (and manifest.json) together.
const pkg = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "package.json"), "utf8")) as {
  name: string;
  version: string;
};

export const SERVER_NAME = "beeswax-shares";
export const SERVER_VERSION: string = pkg.version;

// What changed in this release; server_info reports it. Keep in step with CHANGELOG.md.
export const RELEASE_NOTES =
  "1.20.0: list_reference_mixes lists the published asset mixes a trustee can set a fund's mix beside (the ATO's SMSF " +
  "statistics by sector, fund size and phase; APRA's MySuper aggregate; the Future Fund), each with its source and " +
  "date. get_mix_comparison sets the fund's mix today beside one the trustee names: % by class and the difference in " +
  "percentage points, with the publisher's lines. Arithmetic only: never pick a mix, rank them or suggest a change.";

// Tools added in this release; server_info lists them.
export const NEW_TOOLS: string[] = ["list_reference_mixes", "get_mix_comparison"];
