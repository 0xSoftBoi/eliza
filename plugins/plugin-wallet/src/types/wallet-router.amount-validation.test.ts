import { describe, expect, it } from "vitest";
import { parseWalletRouterParams } from "./wallet-router";

const params = (amount: string | number) => ({ subaction: "transfer", chain: "solana", amount });

describe("wallet router amount validation", () => {
  it.each(["1", "1.0", "0.5", ".5", 1, 0.5])("accepts positive decimal amount %s", (amount) => {
    expect(parseWalletRouterParams(params(amount)).amount).toBe(String(amount));
  });
  it("preserves very small positive decimal strings without float underflow", () => {
    const amount = `0.${"0".repeat(400)}1`;
    expect(parseWalletRouterParams(params(amount)).amount).toBe(amount);
  });
  it.each(["1e3", "1E3", "1,000", "1 SOL", "1foo", "Infinity", "NaN", "0", "-1", "0.000"])("rejects ambiguous or non-positive amount %s before chain dispatch", (amount) => {
    expect(() => parseWalletRouterParams(params(amount))).toThrow();
  });
});
