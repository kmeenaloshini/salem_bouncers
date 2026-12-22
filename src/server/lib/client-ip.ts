import { isIP } from "node:net";

/**
 * Client IP extraction for rate limiting.
 *
 * Two header kinds are handled differently on purpose:
 *
 *  - `x-forwarded-for` is a CHAIN. Every proxy appends the address of the peer it received the
 *    request from, so entries on the left can be forged by the client. With N trusted proxies of
 *    your own, the real client is the Nth entry from the RIGHT. Entries further left are never
 *    trusted. If the chain is shorter than N, the request did not pass through the expected
 *    proxies and no IP is returned.
 *
 *  - Every other allowed header (`x-real-ip`, `cf-connecting-ip`, ...) carries ONE address set
 *    by the edge. `trustedHops` is irrelevant for them. A value with a comma (including several
 *    header lines merged by the runtime) or anything that is not exactly one IP is rejected,
 *    because guessing which entry is real would be a security decision made on forged data.
 *
 * Returned addresses are normalised so one client cannot get several rate-limit buckets by
 * writing its address differently: IPv6 is lower-cased and compressed, and IPv4-mapped IPv6
 * (::ffff:203.0.113.9) becomes plain IPv4.
 */

const CHAIN_HEADER = "x-forwarded-for";
const HEADER_NAME_PATTERN = /^[a-z0-9-]+$/;
/** Real headers are far shorter; this bounds the work done on hostile input. */
const MAX_HEADER_LENGTH = 2048;

const BRACKETED_IPV6 = /^\[([^\]\s]+)\](?::(\d{1,5}))?$/;
const IPV4_WITH_PORT = /^(\d{1,3}(?:\.\d{1,3}){3}):(\d{1,5})$/;
const IPV4_MAPPED_IPV6 = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/;

/**
 * @param headers      request headers
 * @param headerName   which header carries the client IP (validated by the environment config)
 * @param trustedHops  number of YOUR proxies in front of the app; used for x-forwarded-for only
 * @returns the client IP, or null when the header is missing or does not hold a valid address
 * @throws RangeError when `trustedHops` or `headerName` is itself invalid (a configuration bug,
 *         deliberately not turned into a default)
 */
export function getClientIp(headers: Headers, headerName: string, trustedHops: number): string | null {
  if (!Number.isSafeInteger(trustedHops) || trustedHops < 1) {
    throw new RangeError("trustedHops must be a positive integer");
  }

  const name = headerName.trim().toLowerCase();
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new RangeError("headerName must be a valid HTTP header name");
  }

  const raw = headers.get(name);
  if (raw === null || raw.length > MAX_HEADER_LENGTH) return null;

  return name === CHAIN_HEADER ? selectFromChain(raw, trustedHops) : parseSingleValue(raw);
}

/** x-forwarded-for: pick the entry `trustedHops` positions from the right. */
function selectFromChain(raw: string, trustedHops: number): string | null {
  // Empty entries are kept (not filtered) so positions counted from the right stay accurate.
  const entries = raw.split(",").map((entry) => entry.trim());
  if (entries.length < trustedHops) return null;
  return parseIpCandidate(entries[entries.length - trustedHops]);
}

/** Single-value headers: the whole value must be exactly one address. */
function parseSingleValue(raw: string): string | null {
  if (raw.includes(",")) return null;
  return parseIpCandidate(raw);
}

/**
 * Accepts: IPv4, IPv4:port, IPv6, [IPv6], [IPv6]:port. Returns the normalised address without
 * port, or null for anything else (empty, hostnames, zone ids, out-of-range ports, ...).
 */
function parseIpCandidate(value: string): string | null {
  const text = value.trim();
  if (!text) return null;

  let address: string;

  const bracketed = BRACKETED_IPV6.exec(text);
  if (bracketed) {
    if (!isValidPort(bracketed[2])) return null;
    address = bracketed[1];
    if (isIP(address) !== 6) return null;
  } else {
    const withPort = IPV4_WITH_PORT.exec(text);
    if (withPort) {
      if (!isValidPort(withPort[2])) return null;
      address = withPort[1];
    } else {
      address = text;
    }
  }

  // Zone ids (fe80::1%eth0) are local-link details, never a valid public client address.
  if (address.includes("%")) return null;

  const family = isIP(address);
  if (family === 4) return hasCanonicalOctets(address) ? address : null;
  if (family === 6) return normalizeIpv6(address);
  return null;
}

function isValidPort(port: string | undefined): boolean {
  if (port === undefined) return true;
  const value = Number(port);
  return Number.isInteger(value) && value >= 1 && value <= 65_535;
}

/** Reject octets with leading zeros ("010"): some parsers read them as octal. */
function hasCanonicalOctets(ipv4: string): boolean {
  return ipv4.split(".").every((octet) => octet === String(Number(octet)));
}

function normalizeIpv6(address: string): string | null {
  let canonical: string;
  try {
    // The WHATWG URL parser compresses and lower-cases IPv6 literals.
    canonical = new URL(`http://[${address}]`).hostname.slice(1, -1);
  } catch {
    return null;
  }

  const mapped = IPV4_MAPPED_IPV6.exec(canonical);
  if (mapped) {
    const high = parseInt(mapped[1], 16);
    const low = parseInt(mapped[2], 16);
    return `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
  }
  return canonical;
}