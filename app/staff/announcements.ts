"use server";

import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import nodemailer from "nodemailer";
import { readStaffCookie } from "@/lib/auth";
import { STAFF_COOKIE } from "@/lib/constants";
import { getFarm } from "@/lib/db";

const sender = "wildernessfarmspv@gmail.com";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");

async function staff() {
  if (!readStaffCookie((await cookies()).get(STAFF_COOKIE)?.value)) throw Error("Sign in again");
  return getFarm();
}

function audience(db: ReturnType<typeof getFarm>) {
  const excluded = db.mailOptOuts();
  const people = new Map<string, string>();
  for (const row of db.listWaitlist()) {
    const email = row.email.trim().toLowerCase();
    if (/^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email) && !excluded.has(hash(email))) people.set(hash(email), email);
  }
  return people;
}

export async function previewAudience() {
  const db = await staff();
  return { ids: Array.from(audience(db).keys()), ready: Boolean(process.env.FARM_GMAIL_APP_PASSWORD && db.mailDurable()) };
}

export async function optOut(form: FormData) {
  const token = String(form.get("token"));
  const db = getFarm();
  if (!db.mailDurable() || !/^[a-f0-9]{48}$/.test(token)) return false;
  const id = db.mailValue("link:" + token);
  if (!id) return false;
  db.mailInsert("off:" + id, "1");
  return true;
}

export async function sendBatch(data: FormData, ids: string[], test: boolean) {
  const db = await staff();
  const pass = process.env.FARM_GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  if (!pass || !db.mailDurable()) throw Error("Not connected");
  const subject = String(data.get("subject") || "").trim();
  const body = String(data.get("body") || "").trim();
  const address = String(data.get("address") || "").trim();
  if (!subject || !body || !address || subject.length > 140 || body.length > 8000 || address.length > 240 ||
      /[\r\n]/.test(subject + address) || !Array.isArray(ids) || ids.length > 3 || typeof test !== "boolean") throw Error("Invalid announcement");
  const file = data.get("photo");
  const attachments: {filename: string; content: Buffer; contentType: string}[] = [];
  if (file instanceof File && file.size) {
    if (file.size > 750000) throw Error("Photo too large");
    const content = Buffer.from(await file.arrayBuffer());
    if (content.toString("hex", 0, 3) !== "ffd8ff") throw Error("JPEG required");
    attachments.push({ filename: "Wilderness-Farms.jpg", content, contentType: "image/jpeg" });
  }
  const digest = createHash("sha256").update(JSON.stringify([subject,body,address])).update(attachments[0]?.content ?? "").digest("hex");
  const transport = nodemailer.createTransport({
    host: "smtp.gmail.com", port: 465, secure: true, auth: { user: sender, pass },
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 15000,
    disableFileAccess: true, disableUrlAccess: true
  });
  const people = audience(db);
  const results = await Promise.all((test ? [hash(sender)] : [...new Set(ids)]).map(async id => {
    const to = test ? sender : people.get(id);
    if (!to || (!test && db.mailValue("off:" + id))) return "skipped";
    const key = "sent:" + digest + ":" + id;
    if (!test && !db.mailInsert(key, "pending")) return db.mailValue(key) === "ok" ? "skipped" : "uncertain";
    const token = randomBytes(24).toString("hex");
    if (!test) db.mailInsert("link:" + token, id);
    const footer = test ? "Unsubscribe (preview only)" : "Unsubscribe from farm announcements: https://wildernesseggs.com/signup?unsubscribe=" + token;
    try {
      await transport.sendMail({
        from: {name:"Wilderness Farms", address:sender}, to, subject: (test ? "[Test] " : "") + subject,
        text: body + "\n\nWilderness Farms\n" + address + "\n" + footer, attachments
      });
    } catch (error) {
      const e = error as {code?: string; responseCode?: number};
      if (e.code === "EAUTH" || e.code === "ECONNECTION" || (e.responseCode ?? 0) >= 400) {
        if (!test) db.mailRelease(key);
        return "failed";
      }
      return "uncertain";
    }
    if (!test) db.mailMarkSent(key);
    return "sent";
  }));
  return results;
}
