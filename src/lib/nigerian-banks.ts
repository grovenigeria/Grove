export interface NigerianBank {
  code: string;
  name: string;
  type: "bank" | "fintech" | "psb";
}

export const NIGERIAN_BANKS: NigerianBank[] = [
  // Commercial, Merchant & Non-Interest Banks (CBN / NIP codes)
  { code: "044", name: "Access Bank", type: "bank" },
  { code: "063", name: "Access Bank (Diamond)", type: "bank" },
  { code: "023", name: "Citibank Nigeria", type: "bank" },
  { code: "050", name: "Ecobank Nigeria", type: "bank" },
  { code: "070", name: "Fidelity Bank", type: "bank" },
  { code: "011", name: "First Bank of Nigeria", type: "bank" },
  { code: "214", name: "First City Monument Bank (FCMB)", type: "bank" },
  { code: "00103", name: "Globus Bank", type: "bank" },
  { code: "058", name: "Guaranty Trust Bank (GTBank)", type: "bank" },
  { code: "030", name: "Heritage Bank", type: "bank" },
  { code: "301", name: "Jaiz Bank", type: "bank" },
  { code: "082", name: "Keystone Bank", type: "bank" },
  { code: "303", name: "Lotus Bank", type: "bank" },
  { code: "107", name: "Optimus Bank", type: "bank" },
  { code: "104", name: "Parallex Bank", type: "bank" },
  { code: "076", name: "Polaris Bank", type: "bank" },
  { code: "105", name: "PremiumTrust Bank", type: "bank" },
  { code: "101", name: "Providus Bank", type: "bank" },
  { code: "106", name: "Signature Bank", type: "bank" },
  { code: "221", name: "Stanbic IBTC Bank", type: "bank" },
  { code: "068", name: "Standard Chartered Bank", type: "bank" },
  { code: "232", name: "Sterling Bank", type: "bank" },
  { code: "100", name: "SunTrust Bank", type: "bank" },
  { code: "302", name: "TAJBank", type: "bank" },
  { code: "102", name: "Titan Trust Bank", type: "bank" },
  { code: "032", name: "Union Bank of Nigeria", type: "bank" },
  { code: "033", name: "United Bank for Africa (UBA)", type: "bank" },
  { code: "215", name: "Unity Bank", type: "bank" },
  { code: "035", name: "Wema Bank", type: "bank" },
  { code: "057", name: "Zenith Bank", type: "bank" },

  // Fintechs, Microfinance Banks & Mobile Money Operators
  { code: "035A", name: "ALAT by Wema", type: "fintech" },
  { code: "50926", name: "Amju Unique MFB", type: "fintech" },
  { code: "565", name: "Carbon (One Finance)", type: "fintech" },
  { code: "50204", name: "Eyowo", type: "fintech" },
  { code: "51318", name: "FairMoney MFB", type: "fintech" },
  { code: "50211", name: "Kuda Bank", type: "fintech" },
  { code: "50304", name: "Mintyn (Mint MFB)", type: "fintech" },
  { code: "50515", name: "Moniepoint MFB", type: "fintech" },
  { code: "999992", name: "OPay (Paycom)", type: "fintech" },
  { code: "100002", name: "Paga", type: "fintech" },
  { code: "999991", name: "PalmPay", type: "fintech" },
  { code: "50746", name: "Parallex MFB", type: "fintech" },
  { code: "50767", name: "Peace MFB", type: "fintech" },
  { code: "51142", name: "Raven Bank", type: "fintech" },
  { code: "50761", name: "Renmoney MFB", type: "fintech" },
  { code: "125", name: "Rubies MFB", type: "fintech" },
  { code: "51310", name: "Sparkle MFB", type: "fintech" },
  { code: "50992", name: "TCF MFB", type: "fintech" },
  { code: "566", name: "VFD Microfinance Bank", type: "fintech" },

  // Payment Service Banks (PSBs)
  { code: "120001", name: "9mobile 9Payment Service Bank (9PSB)", type: "psb" },
  { code: "120002", name: "Hope PSB", type: "psb" },
  { code: "120003", name: "MoMo PSB (MTN)", type: "psb" },
  { code: "120004", name: "SmartCash PSB (Airtel)", type: "psb" },
  { code: "120005", name: "MoneyMaster PSB (Glo)", type: "psb" },
];

export function findNigerianBank(code: string): NigerianBank | undefined {
  return NIGERIAN_BANKS.find((b) => b.code === code);
}
