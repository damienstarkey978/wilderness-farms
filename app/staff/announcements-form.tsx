"use client";

import { useRef, useState } from "react";
import { previewAudience, sendBatch, optOut } from "./announcements";

const button = "rounded-full bg-forest px-5 py-3 text-sm font-medium text-white disabled:opacity-50";
const field = "mt-1 block w-full rounded-xl border border-beige bg-white p-3 text-base";

export function Unsubscribe({token}: {token: string}) {
  const [status,set] = useState("");
  return <section className="mx-auto max-w-xl px-5 py-12">
    <h1 className="font-serif text-3xl text-forest">Farm announcements</h1>
    <p className="my-4">Unsubscribing stops farm updates. You’ll keep your place on the waitlist.</p>
    <form action={async data => {
      try { set(await optOut(data) ? "You’re unsubscribed." : "This link is unavailable. Email wildernessfarmspv@gmail.com for help."); }
      catch { set("Please try again later."); }
    }}>
      <input type="hidden" name="token" value={token}/>
      {!status && <button className={button}>Unsubscribe</button>}
      <p role="status">{status}</p>
    </form>
  </section>;
}

async function jpeg(file: File) {
  if (!file.type.startsWith("image/")) throw Error();
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1280 / Math.max(image.width,image.height));
  canvas.width = Math.round(image.width*scale);
  canvas.height = Math.round(image.height*scale);
  canvas.getContext("2d")!.drawImage(image,0,0,canvas.width,canvas.height);
  image.close();
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b && b.size<=750000 ? resolve(b) : reject(), "image/jpeg",0.82));
}

export function Announcements() {
  const [draft,setDraft] = useState<{data:FormData;ids:string[];ready:boolean;photo:string}|null>(null);
  const [busy,setBusy] = useState(false);
  const [status,set] = useState("");
  const lock = useRef(false);
  const [done,finish] = useState(false);

  async function send(test:boolean) {
    if (!draft || lock.current || done) return;
    if (!test && !window.confirm("Send this announcement to up to " + draft.ids.length + " waitlist members now?")) return;
    lock.current=true; setBusy(true);
    let sent=0, skipped=0, uncertain=0, failed=0;
    try {
      if (test) {
        set("Sending test…");
        const result=await sendBatch(draft.data,[],true);
        set(result[0]==="sent" ? "Test sent to wildernessfarmspv@gmail.com." : "Test could not be confirmed. Check Gmail and the connection.");
        return;
      }
      for(let i=0;i<draft.ids.length;i+=3) {
        set("Keep this page open. Processed " + i + " of " + draft.ids.length + ".");
        const results=await sendBatch(draft.data,draft.ids.slice(i,i+3),false);
        for(const result of results) {
          if(result==="sent") sent++;
          else if(result==="skipped") skipped++;
          else if(result==="failed") failed++;
          else uncertain++;
        }
        if(failed || uncertain) break;
      }
      finish(!failed && !uncertain);
      set(sent+" sent · "+skipped+" skipped · "+failed+" failed · "+uncertain+" unconfirmed."+
        (failed || uncertain ? " Paused. Check Gmail before retrying. Previously sent or unconfirmed copies are blocked." : ""));
    } catch {set("Paused. Check Gmail before retrying. Previously sent or unconfirmed copies are blocked.");}
    finally {lock.current=false;setBusy(false);}
  }
  return <details className="my-4 rounded-2xl border border-beige bg-cream p-4 text-forest">
    <summary className="cursor-pointer font-serif text-2xl">Send Announcement</summary>
    <form hidden={!!draft} onSubmit={async e=>{
      e.preventDefault(); if(lock.current)return;
      lock.current=true;setBusy(true);set("");finish(false);
      const data=new FormData(e.currentTarget);
      try {
        let photo="";
        const file=data.get("photo");
        data.delete("photo");
        if(file instanceof File && file.size){
          const blob=await jpeg(file);
          data.set("photo",blob,"farm.jpg");photo=URL.createObjectURL(blob);
        }
        const info=await previewAudience();
        setDraft({...info,data,photo});
      }catch{set("Preview failed. Check your connection or try a smaller JPEG or PNG.");}
      finally{lock.current=false;setBusy(false);}
    }}>
      <fieldset disabled={busy} className="mt-4 grid min-w-0 gap-4 text-sm">
        <p>Each waitlist member gets a private copy. Only send updates they signed up for.</p>
        <label>Subject<input name="subject" required maxLength={140} pattern=".*\S.*" className={field}/></label>
        <label>Message<textarea name="body" required rows={7} maxLength={8000} className={field}/></label>
        <label>Farm mailing address for the email footer<input name="address" required maxLength={240} className={field}/></label>
        <label>Farm photo (optional)<input type="file" accept="image/jpeg,image/png,image/webp" name="photo" className={field}/></label>
        <button className={button}>Preview email</button>
      </fieldset>
    </form>
    {draft && <div className="mt-4 grid min-w-0 gap-4 text-sm">
      <p>{draft.ids.length} eligible addresses · From wildernessfarmspv@gmail.com</p>
      <div className="rounded-xl bg-white p-4 [overflow-wrap:anywhere]">
        <h3 className="font-serif text-2xl">{String(draft.data.get("subject"))}</h3>
        <p className="my-5 whitespace-pre-wrap">{String(draft.data.get("body"))}</p>
        <p>Wilderness Farms<br/>{String(draft.data.get("address"))}<br/>Unsubscribe from farm announcements</p>
        {draft.photo && <figure className="mt-4"><img className="max-h-64 rounded-xl" src={draft.photo} alt="Selected attachment"/><figcaption>Photo attachment</figcaption></figure>}
      </div>
      {!draft.ready && <p>Sending is off. Connect the farm Gmail account and persistent database before sending.</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={busy} onClick={()=>{if(draft.photo)URL.revokeObjectURL(draft.photo);setDraft(null);set("");}}>Edit message</button>
        <button type="button" className={button} disabled={!draft.ready||busy||done} onClick={()=>send(true)}>Test to farm inbox</button>
        <button type="button" className={button} disabled={!draft.ready||busy||done||!draft.ids.length} onClick={()=>send(false)}>Send to {draft.ids.length} members</button>
      </div>
    </div>}
    <p role="status" className="mt-2 text-sm">{status}</p>
  </details>;
}
