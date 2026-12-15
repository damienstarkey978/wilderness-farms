import Image from "next/image";

export function PhoneWordmark() {
  return (
    <div style={{ background: "linear-gradient(to bottom, transparent, rgba(255,250,234,.83) 36%, rgba(255,250,234,.87) 60%, transparent 96%), url('/farm-clearing.jpg') center / cover no-repeat" }} className="isolate w-full md:hidden">
      <Image
        src="/wilderness-farms-wordmark.jpg"
        alt="Wilderness Farms, Ponte Vedra Beach, Florida"
        width={2172}
        height={724}
        priority
        unoptimized
        className="block h-auto w-full max-w-none object-contain mix-blend-multiply"
      />
    </div>
  );
}
