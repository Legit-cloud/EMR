import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

import type { APIRequestContext } from "@playwright/test";

export type Seed = {
  run: string;
  password: string;
  users: Record<
    | "doctor"
    | "desk"
    | "billing"
    | "login"
    | "pharmacist"
    | "admin"
    | "hr"
    | "compliance"
    | "portal",
    { username: string; email: string; otp_key: string }
  >;
  physician_id: string;
  patient: { id: string; name: string; mrn: string };
  queued_appointment_id: string;
  queued_patient: string;
  queued_patient_id: string;
  encounter_id: string;
  invoice_id: string;
  prescription_to_dispense_id: string;
  uninsured_invoice_id: string;
  duplicate_review_id: string;
  booking_date: string;
};

/** Written by `manage.py seed_e2e` (a fresh synthetic tenant per run). */
export function loadSeed(): Seed {
  return JSON.parse(readFileSync(path.join(__dirname, ".seed.json"), "utf-8"));
}

export function authFile(role: string): string {
  return path.join(__dirname, ".auth", `${role}.json`);
}

/**
 * The 6-digit code an authenticator app would show right now for a key (RFC 6238: HMAC-SHA1,
 * 30-second steps). The seed gives every test user a confirmed authenticator with a known key.
 */
export function authenticatorCode(hexKey: string, at = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const hash = createHmac("sha1", Buffer.from(hexKey, "hex")).update(counter).digest();
  const offset = hash[hash.length - 1] & 0x0f;
  const value = hash.readUInt32BE(offset) & 0x7fffffff;
  return String(value % 1_000_000).padStart(6, "0");
}

/** Letters only (names reject digits), derived from the run id so each run is unique. */
export function lettersFrom(run: string): string {
  return run
    .replace(/[^0-9a-f]/g, "")
    .slice(-6)
    .split("")
    .map((c) => "abcdefghijklmnop"[parseInt(c, 16)])
    .join("");
}

/** Send an unsafe API request with the CSRF header, from a signed-in request context. */
export async function apiPost(request: APIRequestContext, url: string, data: unknown) {
  const state = await request.storageState();
  const csrf = state.cookies.find((c) => c.name === "csrftoken")?.value ?? "";
  return request.post(url, { data, headers: { "X-CSRFToken": csrf } });
}
