import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Api } from "../api.js";
import { BASE_URL, toResult } from "../api.js";
import { RELEASE_NOTES, NEW_TOOLS, SERVER_NAME, SERVER_VERSION } from "../version.js";
import { fundId, isoDate, pageParam, perPageParam, READS } from "../shared.js";

export function register(server: McpServer, api: Api): void {
  server.registerTool(
    "whoami",
    {
      title: "Who am I",
      annotations: READS,
      description:
        "Identify the authenticated Beeswax Shares user, the API token's scopes, and the SMSF funds the token " +
        "can access (with their fund IDs). Call this FIRST in a session to discover fund IDs — almost every " +
        "other tool needs a fund_id.",
      inputSchema: {}
    },
    async () => {
      const me = await api("GET", "/me");
      const body = me.body && typeof me.body === "object" && !Array.isArray(me.body) ? me.body : { me: me.body };
      return toResult({ ...me, body: { ...body, mcp_server: serverInfo() } });
    }
  );

  server.registerTool(
    "server_info",
    {
      title: "MCP server info",
      annotations: READS,
      description:
        "Report this MCP server's name, version, release notes, the tools new in this release, tool count and the API base URL it talks to. Makes no API " +
        "call, so it works even when the token is missing or wrong. Use it to confirm which release of the " +
        "Beeswax Shares connector a session is running (whoami also returns this under mcp_server).",
      inputSchema: {}
    },
    async () => toResult({ body: serverInfo() })
  );

  function serverInfo() {
    // Registered tools on the underlying SDK server (private field; count only).
    const registered = (server as unknown as { _registeredTools?: Record<string, unknown> })._registeredTools;
    return {
      name: SERVER_NAME,
      version: SERVER_VERSION,
      release_notes: RELEASE_NOTES,
      new_tools: NEW_TOOLS,
      tool_count: registered ? Object.keys(registered).length : undefined,
      api_base_url: BASE_URL
    };
  }

  server.registerTool(
    "list_funds",
    {
      title: "List funds",
      annotations: READS,
      description:
        "List your SMSF funds with headline figures: total value, cost base, unrealised gain/loss, total " +
        "income, true return percentages, active holdings count and current financial year. Use when you need " +
        "fund-level numbers; use whoami if you only need fund IDs.",
      inputSchema: { page: pageParam, per_page: perPageParam }
    },
    async ({ page, per_page }) => toResult(await api("GET", "/funds", { query: { page, per_page } }))
  );

  server.registerTool(
    "get_portfolio",
    {
      title: "Get portfolio snapshot",
      annotations: READS,
      description:
        "Full portfolio snapshot for one SMSF fund: fund summary (value, cost base, unrealised gain/loss, " +
        "income, true return), asset allocation percentages, and every active holding with current value and " +
        "returns. The best single call to answer 'how is the fund doing?' or 'what do we hold?'. All amounts AUD. " +
        "Listed holdings' current prices come from Yahoo Finance (end-of-day close, or a ~15–20 min delayed " +
        "quote if refreshed on the web); unlisted assets carry the last update_price/record_valuation figure.",
      inputSchema: { fund_id: fundId }
    },
    async ({ fund_id }) => toResult(await api("GET", `/funds/${fund_id}/portfolio`))
  );

  server.registerTool(
    "get_strategy_mix",
    {
      title: "Get fund mix against the investment strategy",
      annotations: READS,
      description:
        "The fund's mix by investment-strategy asset class (Australian shares, international shares, property, " +
        "fixed interest, cash, alternatives, other) against the ranges in the trustees' investment strategy in " +
        "force: today's values, or the 30 June values the return uses when financial_year is given. Each class " +
        "has its value, % of the fund (holdings plus bank cash), the strategy's range and a status (within, " +
        "below, above, below_min_amount, no_range); `strategy.web_url` opens the strategy. A holding counts in one class unless the " +
        "trustee entered a spread across classes on it from its issuer's published figures (`split_holdings`). Report these as facts " +
        "against the trustees' own ranges. Never suggest a range, an allocation or a trade: what the trustees do " +
        "when a class leaves its range is in their strategy and is their decision.",
      inputSchema: {
        fund_id: fundId,
        financial_year: z
          .string()
          .optional()
          .describe('Financial year label, e.g. "2024-25", for the mix at that 30 June. Omit for today.')
      }
    },
    async ({ fund_id, financial_year }) =>
      toResult(await api("GET", `/funds/${fund_id}/strategy_mix`, { query: { financial_year } }))
  );

  server.registerTool(
    "list_reference_mixes",
    {
      title: "List published asset mixes",
      annotations: READS,
      description:
        "The published asset mixes a trustee can set a fund's mix beside: measured allocations from a regulator " +
        "or public body (the ATO's SMSF statistics for the whole sector, each fund-size band and each phase; " +
        "APRA's MySuper aggregate; the Future Fund), each with its publisher, date, source URL and % by " +
        "investment-strategy class. They are dated facts, not models, targets or recommendations. Never pick one " +
        "for the trustee, call one typical or suitable for their fund, or rank them: list them and let the trustee " +
        "choose, then call get_mix_comparison with its key.",
      inputSchema: {}
    },
    async () => toResult(await api("GET", "/reference_mixes"))
  );

  server.registerTool(
    "get_mix_comparison",
    {
      title: "Get fund mix beside a published mix",
      annotations: READS,
      description:
        "The fund's mix today by investment-strategy class beside one published mix the trustee has named " +
        "(`reference` is a key from list_reference_mixes): each class's value and % of the fund, the published %, " +
        "and difference_points (the fund's share minus the published share). Also returns the publisher's own " +
        "lines and which class each was counted in, the notes on what the figures can't show, and `web_url` for " +
        "the page. Report the figures as arithmetic only. A difference is not a gap to close: never describe the " +
        "fund as over, under, high, low, right or wrong against the mix, and never suggest a change or a trade. " +
        "What the fund may hold is set by the trustees' own strategy ranges (get_strategy_mix).",
      inputSchema: {
        fund_id: fundId,
        reference: z.string().describe("Key of the published mix, from list_reference_mixes, as named by the trustee.")
      }
    },
    async ({ fund_id, reference }) =>
      toResult(await api("GET", `/funds/${fund_id}/mix_comparison`, { query: { reference } }))
  );

  server.registerTool(
    "get_fund_profile",
    {
      title: "Get fund profile",
      annotations: READS,
      description:
        "Six measurements of the fund from its own ledger, each with its unit, the working behind it and the fixed " +
        "scale the web page draws it on: income (12-month income as % of value), franking (credits as % of the most " +
        "that income could carry), largest holding (% of value), international shares (% of value), listed and " +
        "cash (% of value) and recorded costs (% of value a year). They are descriptions: no axis runs from worse " +
        "to better and there is no overall score. Report each figure with its unit; never call one high, low, " +
        "good, weak or risky, never rate the fund, and never suggest a change to move a figure. `help` is the " +
        "topic (get_help) that explains each measurement in both directions; `web_url` opens Fund → Fund profile.",
      inputSchema: { fund_id: fundId }
    },
    async ({ fund_id }) => toResult(await api("GET", `/funds/${fund_id}/profile`))
  );

  server.registerTool(
    "get_single_holding_scenario",
    {
      title: "Get whole-fund-in-one-holding arithmetic",
      annotations: READS,
      description:
        "What selling every holding the fund has today would cost, worked from its own ledger, and what would be " +
        "left to put into one holding: each holding's value, cost base, estimated selling costs and gain or loss by " +
        "parcel (first in, first out), the tax on the net capital gain at the fund's rate with the one-third " +
        "discount, and the fund afterwards. With the trustee's own figures it also returns the mix afterwards " +
        "against the strategy's ranges (`split`) and costs a year on the same rows for the fund as it is and the " +
        "fund in one holding (`fee_percent`, `fund_costs`). Every input is optional and must come from the trustee: " +
        "never choose a holding, look up or guess its fee or spread, or fill in a figure yourself. The result " +
        "assumes no return, income or price for anything. Report the figures as arithmetic only: never say the " +
        "change is or isn't worth making or that either column is better. `leaves_out` lists what isn't counted " +
        "(carried-forward losses, Division 296, a part-pension fund) and `web_url` opens the page on these figures.",
      inputSchema: {
        fund_id: fundId,
        name: z.string().max(80).optional().describe("The trustee's label for the one holding. Not looked up."),
        split: z
          .record(z.string(), z.number().min(0).max(100))
          .optional()
          .describe(
            "The holding's % in each strategy class, adding to 100, as the trustee read it from the issuer. Keys: " +
              "australian_shares, international_shares, property, fixed_interest, cash, alternatives, other."
          ),
        keep_cash: z.number().min(0).optional().describe("Dollars the trustee would keep in the bank."),
        brokerage: z.number().min(0).optional().describe("Dollars of brokerage on the purchase, the trustee's figure."),
        fee_percent: z.number().min(0).max(100).optional().describe("The holding's yearly fee in %, the trustee's figure."),
        fund_costs: z.number().min(0).optional().describe("The fund's running costs a year in dollars, the trustee's figure.")
      }
    },
    async ({ fund_id, split, ...rest }) => {
      const query: Record<string, string | number> = {};
      for (const [key, value] of Object.entries(rest)) if (value !== undefined) query[key] = value as string | number;
      for (const [klass, percent] of Object.entries(split ?? {})) query[`split[${klass}]`] = percent;
      return toResult(await api("GET", `/funds/${fund_id}/single_holding_scenario`, { query }));
    }
  );

  server.registerTool(
    "list_holdings",
    {
      title: "List holdings",
      annotations: READS,
      description:
        "List holdings in a fund, with filters. Use to find a holding's ID by ticker or name (e.g. before " +
        "record_cost or update_price), or to review holdings by status. Returns valuation and gain/loss per holding.",
      inputSchema: {
        fund_id: fundId,
        status: z.string().optional().describe('Filter by holding status, e.g. "active" or "sold"'),
        ticker: z.string().optional().describe('Exact ticker symbol match (case-insensitive), e.g. "VAS"'),
        search: z.string().optional().describe("Substring search over holding name and ticker"),
        page: pageParam,
        per_page: perPageParam
      }
    },
    async ({ fund_id, status, ticker, search, page, per_page }) =>
      toResult(
        await api("GET", `/funds/${fund_id}/holdings`, {
          query: { status, ticker, search, page, per_page }
        })
      )
  );

  server.registerTool(
    "get_holding_analysis",
    {
      title: "Get holding analysis",
      annotations: READS,
      description:
        "Deep analysis of a single holding: true return (income + growth − costs), annualised return, income " +
        "totals (dividends, distributions, interest, rent, franking credits), costs to date, CGT discount " +
        "eligibility, estimated CGT and net proceeds if sold today. Use when asked how a specific " +
        "investment has really performed, or about the tax impact of selling. All amounts AUD. `in_this_fund` " +
        "adds the holding's share of the fund and of its asset class, its income and franking credits over 12 " +
        "months, its share of the fund's income, and each parcel still held (first in, first out) with its gain " +
        "and the tax if sold today. Report these as measurements: never as a view on holding or selling.",
      inputSchema: {
        fund_id: fundId,
        holding_id: z.number().int().positive().describe("Holding ID (find via list_holdings)")
      }
    },
    async ({ fund_id, holding_id }) =>
      toResult(await api("GET", `/funds/${fund_id}/holdings/${holding_id}/analysis`))
  );

  server.registerTool(
    "search_transactions",
    {
      title: "Search transactions",
      annotations: READS,
      description:
        "Search the fund's transaction ledger across all holdings — this is the 'memory recall' tool for " +
        "your SMSF record-keeping. Use to answer 'did we already record this dividend?', 'what did we buy " +
        "in FY 2025-26?', or to check for duplicates before proposing a new record. Filter by type, financial " +
        "year, date range and ticker. Results are newest-first and paginated.",
      inputSchema: {
        fund_id: fundId,
        transaction_type: z
          .string()
          .optional()
          .describe('Filter by type, e.g. "buy", "sell", "dividend", "distribution", "interest", "rental_income"'),
        financial_year: z
          .string()
          .optional()
          .describe('Australian financial year label, e.g. "2025-26" (July–June)'),
        from: isoDate("Earliest transaction date (inclusive)").optional(),
        to: isoDate("Latest transaction date (inclusive)").optional(),
        ticker: z.string().optional().describe('Exact ticker symbol (case-insensitive), e.g. "BHP"'),
        page: pageParam,
        per_page: perPageParam
      }
    },
    async ({ fund_id, transaction_type, financial_year, from, to, ticker, page, per_page }) =>
      toResult(
        await api("GET", `/funds/${fund_id}/transactions`, {
          query: { transaction_type, financial_year, from, to, ticker, page, per_page }
        }),
        { untrusted: true }
      )
  );
}
