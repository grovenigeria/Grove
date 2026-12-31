import { afterEach, describe, expect, it, vi } from "vitest";
import { NIGERIAN_BANKS, findNigerianBank } from "@/lib/nigerian-banks";
import {
  ACCOUNT_NOT_FOUND_ERROR,
  ACCOUNT_VERIFY_ERROR,
  canSaveVerifiedBank,
  getBankResolver,
  getBankResolverProviderId,
  isSavedAccountVerified,
  updateBankField,
  validateBankAccountInput,
  type BankVerificationState,
} from "@/lib/bank-resolver";
import {
  clearVelvPayBankListCacheForTests,
  extractVelvPayAccountName,
  fetchVelvPayBankList,
  normalizeVelvPayBankList,
} from "@/lib/payments/velvpay";

describe("payout bank validation & verification", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    clearVelvPayBankListCacheForTests();
    vi.restoreAllMocks();
  });

  it("includes major Nigerian banks and fintechs with valid CBN/NIP codes", () => {
    expect(NIGERIAN_BANKS.length).toBeGreaterThanOrEqual(40);
    expect(findNigerianBank("058")?.name).toContain("GTBank");
    expect(findNigerianBank("50211")?.name).toContain("Kuda");
    expect(findNigerianBank("999992")?.name).toContain("OPay");
    expect(findNigerianBank("50515")?.name).toContain("Moniepoint");
  });

  it("validates 10-digit numeric account numbers and valid bank codes", () => {
    expect(validateBankAccountInput("058", "0123456789")).toEqual({
      ok: true,
      bankName: "Guaranty Trust Bank (GTBank)",
    });

    expect(validateBankAccountInput("058", "12345")).toEqual({
      ok: false,
      error: "Account number must be exactly 10 digits.",
    });
    expect(validateBankAccountInput("058", "012345678a")).toEqual({
      ok: false,
      error: "Account number must be exactly 10 digits.",
    });
    expect(validateBankAccountInput("9999999", "0123456789")).toEqual({
      ok: false,
      error: "Select a valid Nigerian bank or fintech.",
    });
  });

  it("clears verification and confirmation whenever bank or account number is edited", () => {
    const verified: BankVerificationState = {
      bankCode: "000013",
      accountNumber: "0123456789",
      verifiedName: "ADA LOVELACE",
      confirmed: true,
    };
    expect(canSaveVerifiedBank(verified)).toBe(true);

    const editedNumber = updateBankField(verified, { accountNumber: "0123456780" });
    expect(editedNumber.verifiedName).toBeNull();
    expect(editedNumber.confirmed).toBe(false);
    expect(canSaveVerifiedBank(editedNumber)).toBe(false);

    const editedBank = updateBankField(verified, { bankCode: "000014" });
    expect(editedBank.verifiedName).toBeNull();
    expect(editedBank.confirmed).toBe(false);
    expect(canSaveVerifiedBank(editedBank)).toBe(false);
  });

  it("treats legacy 3-digit codes as unverified when VelvPay is active", () => {
    expect(
      isSavedAccountVerified(
        {
          bank_code: "058",
          bank_name: "GTBank",
          account_number: "0123456789",
          account_name: "ADA LOVELACE",
        },
        { provider: "velvpay" }
      )
    ).toBe(false);

    expect(
      isSavedAccountVerified(
        {
          bank_code: "000013",
          bank_name: "GTBank",
          account_number: "0123456789",
          account_name: "ADA LOVELACE",
        },
        { provider: "velvpay" }
      )
    ).toBe(true);
  });

  it("caches, dedupes, sorts VelvPay bank list and falls back on error", async () => {
    process.env.VELVPAY_PUBLIC_KEY = "PK_LIVE_1234567890";
    process.env.VELVPAY_SECRET_KEY = "SK_LIVE_1234567890";

    const normalized = normalizeVelvPayBankList({
      data: [
        { id: 1, code: "000014", name: "Access Bank", logo: "x", created: "2025" },
        { id: 2, code: "000014", name: "Access Bank Duplicate", logo: "y", created: "2025" },
        { id: 3, code: "000013", name: "GTBank", logo: "z", created: "2025" },
      ],
    });
    expect(normalized).toEqual([
      { code: "000014", name: "Access Bank" },
      { code: "000013", name: "GTBank" },
    ]);

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        data: [
          { id: 1, code: "000013", name: "GTBank" },
          { id: 2, code: "000014", name: "Access Bank" },
        ],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const first = await fetchVelvPayBankList();
    expect(first.source).toBe("velvpay");
    expect(first.banks).toEqual([
      { code: "000014", name: "Access Bank" },
      { code: "000013", name: "GTBank" },
    ]);

    // Second call hits 24h cache without fetching again
    const second = await fetchVelvPayBankList();
    expect(second.source).toBe("velvpay");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Clear cache and test fallback when VelvPay fails
    clearVelvPayBankListCacheForTests();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        json: async () => ({ status: "error" }),
      })
    );
    const fallback = await fetchVelvPayBankList();
    expect(fallback.source).toBe("fallback");
    expect(fallback.banks.length).toBeGreaterThanOrEqual(40);
  });

  it("defensively parses VelvPay account name shapes and rejects missing names", () => {
    expect(extractVelvPayAccountName({ data: { account_name: "  ADEBAYO TUNDE " } })).toBe(
      "ADEBAYO TUNDE"
    );
    expect(extractVelvPayAccountName({ data: { accountName: "CHIDI OKAFOR" } })).toBe(
      "CHIDI OKAFOR"
    );
    expect(extractVelvPayAccountName({ data: { name: "AMAKA BELLO" } })).toBe("AMAKA BELLO");
    expect(extractVelvPayAccountName({ account_name: "KEMI ADESINA" })).toBe("KEMI ADESINA");
    expect(extractVelvPayAccountName({ accountName: "MUSA IBRAHIM" })).toBe("MUSA IBRAHIM");
    expect(extractVelvPayAccountName({ data: { account_name: "   " } })).toBeNull();
    expect(extractVelvPayAccountName({ status: "success", data: {} })).toBeNull();
  });

  it("defaults BANK_RESOLVER_PROVIDER to velvpay when PAYMENT_PROVIDER=velvpay and refuses mock in production", () => {
    delete process.env.BANK_RESOLVER_PROVIDER;
    process.env.PAYMENT_PROVIDER = "velvpay";
    expect(getBankResolverProviderId()).toBe("velvpay");

    vi.stubEnv("NODE_ENV", "production");
    process.env.BANK_RESOLVER_PROVIDER = "mock";
    expect(() => getBankResolverProviderId()).toThrow(/forbidden in production/i);
  });

  it("returns friendly error when BankResolver provider is unconfigured or fails", async () => {
    process.env.BANK_RESOLVER_PROVIDER = "velvpay";
    process.env.MOCK_PAYMENTS = "false";
    delete process.env.VELVPAY_PUBLIC_KEY;
    delete process.env.VELVPAY_SECRET_KEY;

    const resolver = getBankResolver();
    await expect(resolver.resolveAccount("000013", "0123456789")).rejects.toThrow(
      ACCOUNT_VERIFY_ERROR
    );
  });

  it("returns specific not-found message on VelvPay 404 and logs err without account number", async () => {
    process.env.BANK_RESOLVER_PROVIDER = "velvpay";
    process.env.VELVPAY_PUBLIC_KEY = "PK_LIVE_1234567890";
    process.env.VELVPAY_SECRET_KEY = "SK_LIVE_1234567890";

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (url: string) => {
        if (String(url).includes("/general/bank-list")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              data: [{ id: 1, code: "000013", name: "GTBank" }],
            }),
          };
        }
        return {
          ok: false,
          status: 404,
          json: async () => ({ status: "error", err: "Account number not found at bank" }),
        };
      })
    );

    const resolver = getBankResolver();
    await expect(resolver.resolveAccount("000013", "0123456789")).rejects.toThrow(
      ACCOUNT_NOT_FOUND_ERROR
    );

    const logged = warnSpy.mock.calls.map((c) => String(c[0])).join("\n");
    expect(logged).toContain("Account number not found at bank");
    expect(logged).not.toContain("0123456789");

    // Non-404 failure still returns generic message
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ status: "error", err: "Internal gateway error" }),
      })
    );
    await expect(resolver.resolveAccount("000013", "0123456789")).rejects.toThrow(
      ACCOUNT_VERIFY_ERROR
    );
  });
});
