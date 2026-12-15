import type { Exchange } from "../types";

/**
 * States that run their own marketplace site, from the CMS Marketplace API /states response (read 2026-12-15).
 * Used for demo mode and as a fallback; live mode asks CMS first because this list changes most years.
 */
const STATE_EXCHANGES: Record<string, [name: string, url: string]> = {
  CA: ["Covered California", "https://www.coveredca.com/"],
  CO: ["Connect for Health Colorado", "https://connectforhealthco.com/"],
  CT: ["Access Health CT", "https://www.accesshealthct.com/"],
  DC: ["DC Health Link", "https://www.dchealthlink.com/"],
  GA: ["Georgia Access", "https://georgiaaccess.gov"],
  ID: ["Your Health Idaho", "https://www.yourhealthidaho.org/"],
  IL: ["Get Covered Illinois", "https://getcoveredillinois.gov/"],
  KY: ["Kynect", "https://kynect.ky.gov/"],
  MA: ["Massachusetts Health Connector", "https://www.mahealthconnector.org/"],
  MD: ["Maryland Health Connection", "https://www.marylandhealthconnection.gov/"],
  ME: ["CoverME.gov", "https://www.coverme.gov/"],
  MN: ["MNsure", "https://www.mnsure.org/"],
  NJ: ["Get Covered NJ", "https://www.nj.gov/getcoverednj/"],
  NM: ["BeWellnm", "https://www.bewellnm.com/"],
  NV: ["Nevada Health Link", "https://www.nevadahealthlink.com/"],
  NY: ["NY State of Health", "https://nystateofhealth.ny.gov/"],
  OR: ["Explore Health", "https://ExploreHealthOR.gov/"],
  PA: ["Pennie", "https://pennie.com/"],
  RI: ["HealthSource RI", "https://healthsourceri.com/"],
  VA: ["Virginia's Insurance Marketplace", "https://www.marketplace.virginia.gov"],
  VT: ["Vermont Health Connect", "https://healthconnect.vermont.gov"],
  WA: ["Washington Healthplanfinder", "https://www.wahealthplanfinder.org/"],
};

export function knownExchange(state: string): Exchange | null {
  const found = STATE_EXCHANGES[state];
  return found ? { state, name: found[0], url: found[1] } : null;
}
