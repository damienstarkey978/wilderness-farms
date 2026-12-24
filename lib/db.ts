import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { floridaDate, mondayOf } from "./dates";
import { openPostgres } from "./pg-sync";
import { DEMO_WAITLIST_NAMES, type Row, type SqlDatabase } from "./sql";
import { classifyAddress, type AddressFlag } from "./address";
import {
  CAPS,
  PENDING_HOLD_MS,
  WEEKDAY_LABEL,
  WEEKDAYS,
  orderAmountCents,
  type Cadence,
  type Weekday,
} from "./constants";
import { validateEarlyAccess, validateRequest, type EarlyAccessInput, type RequestInput } from "./parse";

export type SignupStatus = "interest" | "pending_payment" | "confirmed" | "canceled" | "fulfilled";
export type StopState = "on_the_way" | "arrived";
export type SignupKind = "waitlist" | "order";
export type LedgerDirection = "in" | "out";
export type LedgerCategory = "egg_sales" | "feed" | "cartons" | "gas" | "other" | "pay";
export type Payee = "gavin" | "hollis";

export type LedgerEntry = {
  id: string;
  createdAt: string;
  occurredOn: string;
  direction: LedgerDirection;
  category: LedgerCategory;
  amountCents: number;
  note: string;
  staffName: string;
  payee: Payee | null;
  weekStart: string | null;
};

export type Signup = {
  id: string;
  createdAt: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  addressFlag: AddressFlag;
  addressNote: string;
  zip: string;
  consent: boolean;
  dozens: number;
  cadence: Cadence | "";
  weekday: Weekday | "";
  kind: SignupKind;
  status: SignupStatus;
  amountCents: number | null;
  stripeSessionId: string | null;
  pendingExpiresAt: string | null;
  fulfilledAt: string | null;
  canceledAt: string | null;
};

export type CapacityDay = {
  weekday: Weekday;
  label: string;
  cap: number;
  reserved: number;
  remaining: number;
};

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS signups (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  address_flag TEXT NOT NULL,
  address_note TEXT NOT NULL,
  dozens INTEGER NOT NULL,
  cadence TEXT NOT NULL,
  weekday TEXT NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL,
  amount_cents INTEGER,
  stripe_session_id TEXT,
  pending_expires_at TEXT,
  fulfilled_at TEXT,
  canceled_at TEXT
);
CREATE INDEX IF NOT EXISTS signups_weekday_status ON signups (weekday, status);
CREATE TABLE IF NOT EXISTS ledger (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  occurred_on TEXT NOT NULL,
  direction TEXT NOT NULL,
  category TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  note TEXT NOT NULL,
  staff_name TEXT NOT NULL,
  payee TEXT,
  week_start TEXT
);
CREATE TABLE IF NOT EXISTS deliveries (
  id TEXT PRIMARY KEY,
  signup_id TEXT NOT NULL,
  delivered_on TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (signup_id, delivered_on)
);
CREATE TABLE IF NOT EXISTS route_order (
  weekday TEXT NOT NULL,
  signup_id TEXT NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY (weekday, signup_id)
);
CREATE TABLE IF NOT EXISTS day_tasks (
  work_date TEXT NOT NULL,
  task TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  PRIMARY KEY (work_date, task)
);
CREATE TABLE IF NOT EXISTS stop_progress (
  work_date TEXT NOT NULL,
  signup_id TEXT NOT NULL,
  state TEXT NOT NULL,
  staff_id TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (work_date, signup_id)
);
CREATE TABLE IF NOT EXISTS visitors (
  id TEXT PRIMARY KEY,
  seen_on TEXT NOT NULL
);
`;

function text(row: Row, key: string): string {
  const value = row[key];
  return value == null ? "" : String(value);
}

function textOrNull(row: Row, key: string): string | null {
  const value = row[key];
  return value == null ? null : String(value);
}

function mapLedger(row: Row): LedgerEntry {
  const payee = textOrNull(row, "payee");
  return {
    id: text(row, "id"),
    createdAt: text(row, "created_at"),
    occurredOn: text(row, "occurred_on"),
    direction: text(row, "direction") as LedgerDirection,
    category: text(row, "category") as LedgerCategory,
    amountCents: Number(row.amount_cents),
    note: text(row, "note"),
    staffName: text(row, "staff_name"),
    payee: payee === "gavin" || payee === "hollis" ? payee : null,
    weekStart: textOrNull(row, "week_start"),
  };
}

function mapSignup(row: Row): Signup {
  return {
    id: text(row, "id"),
    createdAt: text(row, "created_at"),
    name: text(row, "name"),
    email: text(row, "email"),
    phone: text(row, "phone"),
    address: text(row, "address"),
    addressFlag: text(row, "address_flag") as AddressFlag,
    addressNote: text(row, "address_note"),
    zip: text(row, "zip"),
    consent: Number(row.consent) === 1,
    dozens: Number(row.dozens),
    cadence: text(row, "cadence") as Cadence | "",
    weekday: text(row, "weekday") as Weekday | "",
    kind: text(row, "kind") as SignupKind,
    status: text(row, "status") as SignupStatus,
    amountCents: row.amount_cents == null ? null : Number(row.amount_cents),
    stripeSessionId: textOrNull(row, "stripe_session_id"),
    pendingExpiresAt: textOrNull(row, "pending_expires_at"),
    fulfilledAt: textOrNull(row, "fulfilled_at"),
    canceledAt: textOrNull(row, "canceled_at"),
  };
}

export class FarmStore {
  constructor(private readonly db: SqlDatabase) {}

  close(): void {
    this.db.close();
  }

  getGreenlit(): boolean {
    const row = this.db.prepare("SELECT value FROM settings WHERE key = 'greenlit'").get();
    return row?.value === "1";
  }

  setGreenlit(on: boolean): void {
    this.db
      .prepare(
        `INSERT INTO settings (key, value) VALUES ('greenlit', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      )
      .run(on ? "1" : "0");
  }

  listSignups(): Signup[] {
    return this.db
      .prepare("SELECT * FROM signups ORDER BY created_at DESC, id DESC")
      .all()
      .map(mapSignup);
  }

  getSignup(id: string): Signup | null {
    const row = this.db.prepare("SELECT * FROM signups WHERE id = ?").get(id);
    return row ? mapSignup(row) : null;
  }

  findBySession(sessionId: string): Signup | null {
    const row = this.db.prepare("SELECT * FROM signups WHERE stripe_session_id = ?").get(sessionId);
    return row ? mapSignup(row) : null;
  }

  reserved(weekday: Weekday, now = new Date()): number {
    const row = this.db
      .prepare(
        `SELECT COALESCE(SUM(dozens), 0) AS dozen
         FROM signups
         WHERE weekday = ?
           AND kind = 'order'
           AND (
             status = 'confirmed'
             OR (status = 'pending_payment' AND pending_expires_at > ?)
           )`,
      )
      .get(weekday, now.toISOString());
    return Number(row?.dozen ?? 0);
  }

  capacity(now = new Date()): CapacityDay[] {
    return WEEKDAYS.map((weekday) => {
      const cap = CAPS[weekday];
      const reserved = this.reserved(weekday, now);
      return {
        weekday,
        label: WEEKDAY_LABEL[weekday],
        cap,
        reserved,
        remaining: Math.max(0, cap - reserved),
      };
    });
  }

  findWaitlistByEmail(email: string): Signup | null {
    const row = this.db
      .prepare(
        `SELECT * FROM signups
         WHERE kind = 'waitlist' AND status = 'interest' AND lower(email) = lower(?)
         ORDER BY created_at ASC, id ASC
         LIMIT 1`,
      )
      .get(email.trim());
    return row ? mapSignup(row) : null;
  }

  insertWaitlist(input: RequestInput, now = new Date()): Signup {
    const checked = validateRequest(input);
    if (!checked.ok) {
      throw new Error(checked.error);
    }
    const place = classifyAddress(input.address);
    return this.insert({
      row: {
        name: input.name,
        email: input.email,
        phone: input.phone,
        address: input.address,
        zip: "",
        dozens: input.dozens,
        cadence: input.cadence,
        weekday: input.weekday,
        consent: false,
      },
      now,
      kind: "waitlist",
      status: "interest",
      amountCents: null,
      pendingExpiresAt: null,
      place,
    });
  }

  insertEarlyAccess(input: EarlyAccessInput, now = new Date()): Signup {
    const checked = validateEarlyAccess(input);
    if (!checked.ok) throw new Error(checked.error);
    const street = input.address.trim();
    const address = street
      ? street.toLowerCase().includes(input.zip.trim().toLowerCase())
        ? street
        : `${street}, ${input.zip.trim()}`
      : input.zip.trim();
    const place = classifyAddress(address);
    return this.insert({
      row: {
        name: input.name,
        email: input.email,
        phone: input.phone,
        address,
        zip: input.zip.trim(),
        dozens: input.dozens ?? 0,
        cadence: input.cadence,
        weekday: input.weekday,
        consent: true,
      },
      now,
      kind: "waitlist",
      status: "interest",
      amountCents: null,
      pendingExpiresAt: null,
      place,
    });
  }

  /**
   * Holds dozen for a checkout. Refuses when the request would pass the day's
   * remaining promise. Caller must release the row if Stripe never starts.
   */
  beginOrder(
    input: RequestInput,
    now = new Date(),
  ): { ok: true; signup: Signup } | { ok: false; code: "capacity"; error: string } {
    const checked = validateRequest(input);
    if (!checked.ok) {
      if (checked.code === "capacity") {
        return { ok: false, code: "capacity", error: checked.error };
      }
      throw new Error(checked.error);
    }
    const cap = CAPS[input.weekday];
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const reserved = this.reserved(input.weekday, now);
      const remaining = cap - reserved;
      if (input.dozens > remaining) {
        this.db.exec("ROLLBACK");
        const label = WEEKDAY_LABEL[input.weekday];
        return {
          ok: false,
          code: "capacity",
          error: `${label} has ${remaining} dozen left. ${input.dozens} would go over.`,
        };
      }
      const place = classifyAddress(input.address);
      const signup = this.insert({
        row: {
          name: input.name,
          email: input.email,
          phone: input.phone,
          address: input.address,
          zip: "",
          dozens: input.dozens,
          cadence: input.cadence,
          weekday: input.weekday,
          consent: false,
        },
        now,
        kind: "order",
        status: "pending_payment",
        amountCents: orderAmountCents(input.dozens),
        pendingExpiresAt: new Date(now.getTime() + PENDING_HOLD_MS).toISOString(),
        place,
      });
      this.db.exec("COMMIT");
      return { ok: true, signup };
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  attachSession(id: string, sessionId: string): void {
    this.db
      .prepare(
        `UPDATE signups SET stripe_session_id = ?
         WHERE id = ? AND status = 'pending_payment'`,
      )
      .run(sessionId, id);
  }

  releasePending(id: string): boolean {
    const result = this.db
      .prepare("DELETE FROM signups WHERE id = ? AND status = 'pending_payment'")
      .run(id);
    return result.changes > 0;
  }

  markConfirmed(id: string): Signup | null {
    this.db
      .prepare(
        `UPDATE signups
         SET status = 'confirmed', pending_expires_at = NULL
         WHERE id = ? AND kind = 'order' AND status = 'pending_payment'`,
      )
      .run(id);
    return this.getSignup(id);
  }

  cancel(id: string, now = new Date()): Signup | null {
    this.db
      .prepare(
        `UPDATE signups
         SET status = 'canceled', canceled_at = ?, pending_expires_at = NULL
         WHERE id = ? AND kind = 'order' AND status IN ('confirmed', 'pending_payment')`,
      )
      .run(now.toISOString(), id);
    return this.getSignup(id);
  }

  fulfill(id: string, now = new Date()): Signup | null {
    this.db
      .prepare(
        `UPDATE signups
         SET status = 'fulfilled', fulfilled_at = ?
         WHERE id = ? AND kind = 'order' AND cadence = 'one_time' AND status = 'confirmed'`,
      )
      .run(now.toISOString(), id);
    return this.getSignup(id);
  }

  listLedger(): LedgerEntry[] {
    return this.db
      .prepare("SELECT * FROM ledger ORDER BY occurred_on DESC, created_at DESC, id DESC")
      .all()
      .map(mapLedger);
  }

  insertLedger(entry: {
    occurredOn: string;
    direction: LedgerDirection;
    category: LedgerCategory;
    amountCents: number;
    note: string;
    staffName: string;
    payee?: Payee | null;
    weekStart?: string | null;
    now?: Date;
  }): LedgerEntry {
    const id = randomUUID();
    const now = entry.now ?? new Date();
    this.db
      .prepare(
        `INSERT INTO ledger (
           id, created_at, occurred_on, direction, category, amount_cents, note, staff_name, payee, week_start
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        now.toISOString(),
        entry.occurredOn,
        entry.direction,
        entry.category,
        entry.amountCents,
        entry.note,
        entry.staffName,
        entry.payee ?? null,
        entry.weekStart ?? null,
      );
    const saved = this.listLedger().find((row) => row.id === id);
    if (!saved) throw new Error("Ledger entry did not save.");
    return saved;
  }

  getCartons(): number {
    const row = this.db.prepare("SELECT value FROM settings WHERE key = 'cartons'").get();
    const count = Number(row?.value ?? 0);
    return Number.isInteger(count) && count > 0 ? count : 0;
  }

  setCartonCount(count: number): void {
    if (!Number.isInteger(count) || count < 0) {
      throw new Error("Carton count has to be a whole number, zero or more.");
    }
    this.db
      .prepare(
        `INSERT INTO settings (key, value) VALUES ('cartons', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      )
      .run(String(count));
  }

  adjustCartons(delta: number): { ok: true; count: number } | { ok: false; error: string } {
    if (!Number.isInteger(delta) || delta === 0) {
      return { ok: false, error: "Enter how many cartons to add or remove." };
    }
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const current = this.getCartons();
      const next = current + delta;
      if (next < 0) {
        this.db.exec("ROLLBACK");
        return { ok: false, error: `Only ${current} cartons on hand. That would go below zero.` };
      }
      this.setCartonCount(next);
      this.db.exec("COMMIT");
      return { ok: true, count: next };
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  recordDelivery(signupId: string, deliveredOn: string, now = new Date()): void {
    this.db
      .prepare(
        `INSERT OR IGNORE INTO deliveries (id, signup_id, delivered_on, created_at)
         VALUES (?, ?, ?, ?)`,
      )
      .run(randomUUID(), signupId, deliveredOn, now.toISOString());
  }

  isDeliveredOn(signupId: string, deliveredOn: string): boolean {
    const row = this.db
      .prepare("SELECT id FROM deliveries WHERE signup_id = ? AND delivered_on = ?")
      .get(signupId, deliveredOn);
    return Boolean(row);
  }

  latestDeliveryOn(signupId: string): string | null {
    const row = this.db
      .prepare("SELECT MAX(delivered_on) AS delivered_on FROM deliveries WHERE signup_id = ?")
      .get(signupId);
    return row?.delivered_on == null ? null : String(row.delivered_on);
  }

  latestDeliveries(): Map<string, string> {
    const rows = this.db
      .prepare("SELECT signup_id, MAX(delivered_on) AS delivered_on FROM deliveries GROUP BY signup_id")
      .all();
    const found = new Map<string, string>();
    for (const row of rows) {
      if (row.delivered_on != null) found.set(String(row.signup_id), String(row.delivered_on));
    }
    return found;
  }

  deliverySignupIds(deliveredOn: string): string[] {
    return this.db
      .prepare("SELECT signup_id FROM deliveries WHERE delivered_on = ?")
      .all(deliveredOn)
      .map((row) => String(row.signup_id));
  }

  confirmedOrders(weekday: Weekday): Signup[] {
    return this.db
      .prepare(
        `SELECT * FROM signups
         WHERE kind = 'order' AND status = 'confirmed' AND weekday = ?
         ORDER BY created_at ASC, id ASC`,
      )
      .all(weekday)
      .map(mapSignup);
  }

  routePosition(weekday: Weekday, signupId: string): number {
    const existing = this.db
      .prepare("SELECT position FROM route_order WHERE weekday = ? AND signup_id = ?")
      .get(weekday, signupId);
    if (existing) return Number(existing.position);
    const max = this.db
      .prepare("SELECT COALESCE(MAX(position), 0) AS n FROM route_order WHERE weekday = ?")
      .get(weekday);
    const position = Number(max?.n ?? 0) + 1;
    this.db
      .prepare("INSERT INTO route_order (weekday, signup_id, position) VALUES (?, ?, ?)")
      .run(weekday, signupId, position);
    return position;
  }

  hasRoutePosition(weekday: Weekday, signupId: string): boolean {
    return Boolean(
      this.db.prepare("SELECT position FROM route_order WHERE weekday = ? AND signup_id = ?").get(weekday, signupId),
    );
  }

  maxRoutePosition(weekday: Weekday): number {
    const row = this.db.prepare("SELECT COALESCE(MAX(position), 0) AS n FROM route_order WHERE weekday = ?").get(weekday);
    return Number(row?.n ?? 0);
  }

  setRoutePosition(weekday: Weekday, signupId: string, position: number): void {
    this.db
      .prepare(
        `INSERT INTO route_order (weekday, signup_id, position) VALUES (?, ?, ?)
         ON CONFLICT (weekday, signup_id) DO UPDATE SET position = excluded.position`,
      )
      .run(weekday, signupId, position);
  }

  dayTasks(workDate: string): { task: string; staffId: string; checkedAt: string }[] {
    return this.db
      .prepare("SELECT task, staff_id, checked_at FROM day_tasks WHERE work_date = ? ORDER BY checked_at ASC")
      .all(workDate)
      .map((row) => ({
        task: text(row, "task"),
        staffId: text(row, "staff_id"),
        checkedAt: text(row, "checked_at"),
      }));
  }

  checklistComplete(workDate: string): boolean {
    const row = this.db.prepare("SELECT COUNT(*) AS n FROM day_tasks WHERE work_date = ?").get(workDate);
    return Number(row?.n ?? 0) >= 3;
  }

  checkDayTask(workDate: string, task: string, staffId: string, now = new Date()): void {
    this.db
      .prepare(
        `INSERT INTO day_tasks (work_date, task, staff_id, checked_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (work_date, task) DO UPDATE SET staff_id = excluded.staff_id, checked_at = excluded.checked_at`,
      )
      .run(workDate, task, staffId, now.toISOString());
  }

  clearDayTask(workDate: string, task: string): void {
    this.db.prepare("DELETE FROM day_tasks WHERE work_date = ? AND task = ?").run(workDate, task);
  }

  routeStarted(workDate: string): boolean {
    const progress = this.db.prepare("SELECT signup_id FROM stop_progress WHERE work_date = ? LIMIT 1").get(workDate);
    if (progress) return true;
    const delivery = this.db.prepare("SELECT id FROM deliveries WHERE delivered_on = ? LIMIT 1").get(workDate);
    return Boolean(delivery);
  }

  stopStates(workDate: string): Map<string, { state: StopState; staffId: string }> {
    const rows = this.db
      .prepare("SELECT signup_id, state, staff_id FROM stop_progress WHERE work_date = ?")
      .all(workDate);
    const found = new Map<string, { state: StopState; staffId: string }>();
    for (const row of rows) {
      const state = text(row, "state");
      if (state === "on_the_way" || state === "arrived") {
        found.set(text(row, "signup_id"), { state, staffId: text(row, "staff_id") });
      }
    }
    return found;
  }

  setStopState(workDate: string, signupId: string, state: StopState, staffId: string, now = new Date()): void {
    this.db
      .prepare(
        `INSERT INTO stop_progress (work_date, signup_id, state, staff_id, updated_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (work_date, signup_id) DO UPDATE SET state = excluded.state, staff_id = excluded.staff_id, updated_at = excluded.updated_at`,
      )
      .run(workDate, signupId, state, staffId, now.toISOString());
  }

  latestStopProgress(signupId: string): { workDate: string; state: StopState; staffId: string } | null {
    const row = this.db
      .prepare(
        `SELECT work_date, state, staff_id FROM stop_progress
         WHERE signup_id = ? ORDER BY work_date DESC, updated_at DESC LIMIT 1`,
      )
      .get(signupId);
    if (!row) return null;
    const state = text(row, "state");
    if (state !== "on_the_way" && state !== "arrived") return null;
    return { workDate: text(row, "work_date"), state, staffId: text(row, "staff_id") };
  }

  mailDurable() {
    return process.env.NODE_ENV !== "production" || (singleton === this && singletonPath === "netlify-db");
  }

  mailValue(key: string) {
    return this.db.prepare("SELECT value FROM settings WHERE key = ?").get("mail:" + key)?.value as string | undefined;
  }

  mailOptOuts() {
    return new Set(this.db.prepare("SELECT value FROM settings WHERE key LIKE 'mail:off:%'").all().map(row => String(row.value)));
  }

  mailInsert(key: string, value: string) {
    return this.db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING")
      .run("mail:" + key, key.startsWith("off:") ? key.slice(4) : value).changes > 0;
  }

  mailMarkSent(key: string) {
    this.db.prepare("UPDATE settings SET value = 'ok' WHERE key = ?").run("mail:" + key);
  }

  mailRelease(key: string) {
    this.db.prepare("DELETE FROM settings WHERE key = ? AND value = 'pending'").run("mail:" + key);
  }

  hiddenStaffIds() {
    return new Set(this.db.prepare("SELECT value FROM settings WHERE key LIKE 'staff:hidden:%'")
      .all().map(row => String(row.value)));
  }

  setStaffHidden(id: string, hide: boolean) {
    if (!this.mailDurable()) throw new Error("Shared database unavailable");
    const key = "staff:hidden:" + id;
    if (hide) {
      this.db.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING").run(key, id);
    } else {
      this.db.prepare("DELETE FROM settings WHERE key = ? AND value = ?").run(key, id);
    }
  }

  listWaitlist(): Signup[] {
    const filter = realWaitlistWhere();
    return this.db
      .prepare(`SELECT * FROM signups WHERE ${filter.sql} ORDER BY created_at DESC, id DESC`)
      .all(...filter.args)
      .map(mapSignup);
  }

  waitlistCount(): number {
    const filter = realWaitlistWhere();
    const row = this.db.prepare(`SELECT COUNT(*) AS n FROM signups WHERE ${filter.sql}`).get(...filter.args);
    return Number(row?.n ?? 0);
  }

  recordVisitor(id: string, now = new Date()): boolean {
    const seenOn = floridaDate(now);
    const result = this.db
      .prepare("INSERT OR IGNORE INTO visitors (id, seen_on) VALUES (?, ?)")
      .run(id, seenOn);
    return result.changes > 0;
  }

  visitorStats(now = new Date()): { today: number; week: number; month: number; total: number } {
    const today = floridaDate(now);
    const weekStart = mondayOf(today) ?? today;
    const monthStart = `${today.slice(0, 7)}-01`;
    const count = (from: string) => {
      const row = this.db
        .prepare("SELECT COUNT(*) AS n FROM visitors WHERE seen_on >= ? AND seen_on <= ?")
        .get(from, today);
      return Number(row?.n ?? 0);
    };
    const total = this.db.prepare("SELECT COUNT(*) AS n FROM visitors").get();
    return {
      today: count(today),
      week: count(weekStart),
      month: count(monthStart),
      total: Number(total?.n ?? 0),
    };
  }

  swapRoutePositions(weekday: Weekday, firstId: string, secondId: string): void {
    const first = this.routePosition(weekday, firstId);
    const second = this.routePosition(weekday, secondId);
    this.db.exec("BEGIN IMMEDIATE");
    try {
      this.db
        .prepare("UPDATE route_order SET position = ? WHERE weekday = ? AND signup_id = ?")
        .run(second, weekday, firstId);
      this.db
        .prepare("UPDATE route_order SET position = ? WHERE weekday = ? AND signup_id = ?")
        .run(first, weekday, secondId);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  private insert(args: {
    row: {
      name: string;
      email: string;
      phone: string;
      address: string;
      zip: string;
      dozens: number;
      cadence: Cadence | "";
      weekday: Weekday | "";
      consent: boolean;
    };
    now: Date;
    kind: SignupKind;
    status: SignupStatus;
    amountCents: number | null;
    pendingExpiresAt: string | null;
    place: { flag: AddressFlag; note: string };
  }): Signup {
    const id = randomUUID();
    this.db
      .prepare(
        `INSERT INTO signups (
           id, created_at, name, email, phone, address, address_flag, address_note,
           dozens, cadence, weekday, kind, status, amount_cents, stripe_session_id,
           pending_expires_at, fulfilled_at, canceled_at, zip, consent
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL, NULL, ?, ?)`,
      )
      .run(
        id,
        args.now.toISOString(),
        args.row.name.trim(),
        args.row.email.trim(),
        args.row.phone.trim(),
        args.row.address.trim(),
        args.place.flag,
        args.place.note,
        args.row.dozens,
        args.row.cadence,
        args.row.weekday,
        args.kind,
        args.status,
        args.amountCents,
        args.pendingExpiresAt,
        args.row.zip.trim(),
        args.row.consent ? 1 : 0,
      );
    const saved = this.getSignup(id);
    if (!saved) throw new Error("Signup did not save.");
    return saved;
  }
}

export function openFarm(file: string): FarmStore {
  mkdirSync(path.dirname(file), { recursive: true });
  const raw = new DatabaseSync(file);
  raw.exec("PRAGMA journal_mode = DELETE");
  raw.exec("PRAGMA busy_timeout = 5000");
  const db = wrapSqlite(raw);
  db.exec(SCHEMA);
  ensureSignupColumns(db);
  return new FarmStore(db);
}

function realWaitlistWhere(): { sql: string; args: string[] } {
  const marks = DEMO_WAITLIST_NAMES.map(() => "?").join(", ");
  return {
    sql: `kind = 'waitlist' AND status = 'interest' AND name NOT IN (${marks})`,
    args: [...DEMO_WAITLIST_NAMES],
  };
}

function wrapSqlite(db: DatabaseSync): SqlDatabase {
  return {
    exec(sql) {
      db.exec(sql);
    },
    prepare(sql) {
      const statement = db.prepare(sql);
      return {
        get(...args) {
          return statement.get(...(args as never[])) as Row | undefined;
        },
        all(...args) {
          return statement.all(...(args as never[])) as unknown as Row[];
        },
        run(...args) {
          const result = statement.run(...(args as never[]));
          return { changes: Number(result.changes) };
        },
      };
    },
    close() {
      db.close();
    },
  };
}

function ensureSignupColumns(db: SqlDatabase): void {
  const names = new Set(
    db
      .prepare("PRAGMA table_info(signups)")
      .all()
      .map((row) => String(row.name)),
  );
  if (!names.has("zip")) db.exec("ALTER TABLE signups ADD COLUMN zip TEXT NOT NULL DEFAULT ''");
  if (!names.has("consent")) db.exec("ALTER TABLE signups ADD COLUMN consent INTEGER NOT NULL DEFAULT 0");
}

let singleton: FarmStore | null = null;
let singletonPath: string | null = null;

function preferredFarmFile(): string {
  return path.join(process.cwd(), "data", "farm.sqlite");
}

// Netlify's server disk is ephemeral. NETLIFY_DB_URL is the durable database.
// Leave it unset and the site still boots on a local sqlite file.
function writableFarmFile(): string {
  const preferred = preferredFarmFile();
  try {
    mkdirSync(path.dirname(preferred), { recursive: true });
    return preferred;
  } catch {
    const fallback = path.join(tmpdir(), "wilderness-farms", "farm.sqlite");
    mkdirSync(path.dirname(fallback), { recursive: true });
    return fallback;
  }
}

export function farmPath(): string {
  return process.env.DATABASE_PATH || writableFarmFile();
}

function durableDatabaseUrl(): string | undefined {
  if (process.env.NEXT_PHASE === "phase-production-build") return undefined;
  const url = process.env.NETLIFY_DB_URL?.trim() ?? "";
  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) return url;
  return undefined;
}

function openDurableFarm(url: string): FarmStore {
  const db = openPostgres(url);
  try {
    db.exec(SCHEMA);
    ensureSignupColumns(db);
  } catch (error) {
    try {
      db.prepare("SELECT COUNT(*) AS n FROM signups").get();
    } catch {
      throw error;
    }
  }
  return new FarmStore(db);
}

export function getFarm(): FarmStore {
  const remote = durableDatabaseUrl();
  const key = remote ? "netlify-db" : farmPath();
  if (!singleton || singletonPath !== key) {
    singleton?.close();
    if (!remote) {
      singleton = openFarm(key);
      singletonPath = key;
    } else {
      try {
        singleton = openDurableFarm(remote);
        singletonPath = key;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(message.replace(/postgres(?:ql)?:\/\/\S+/gi, "postgres://database"));
        singleton = openFarm(farmPath());
        singletonPath = farmPath();
      }
    }
  }
  return singleton;
}
