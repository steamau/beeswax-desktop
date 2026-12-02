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
  "1.21.0: get_fund_profile returns six measurements of the fund from its own ledger (income, franking, largest " +
  "holding, international shares, listed and cash, recorded costs), each with its unit and working. They are " +
  "descriptions with no better end: never score the fund or call a figure good or bad. get_holding_analysis adds " +
  "`in_this_fund`: the holding's share of the fund and its asset class, 12-month income and franking, and each " +
  "parcel still held with the tax if sold today.";

// Tools added in this release; server_info lists them.
export const NEW_TOOLS: string[] = ["get_fund_profile"];
