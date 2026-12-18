import { GlassPanel } from "./glass-panel";

interface BillItem {
  name: string;
  qty: number;
  price: number;
}

interface BillCardProps {
  id: string;
  customer: string;
  time: string;
  amount: number;
  method: "cash" | "qr";
  items: BillItem[];
}

export function BillCard({
  id,
  customer,
  time,
  amount,
  method,
  items,
}: BillCardProps) {
  const isCash = method === "cash";

  return (
    <GlassPanel accent={isCash ? "lime" : "cyan"} className="p-3.5">
      <div className="flex items-start justify-between gap-3">
        {/* Left */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-sm text-white/90">
            <span className="font-medium">#{id}</span>
            <span className="text-white/50">·</span>
            <span className="truncate">{customer}</span>
            <span className="text-white/40 text-xs">{time}</span>
          </div>

          <div className="mt-1.5 space-y-0.5">
            {items.map((item, i) => (
              <div key={i} className="flex justify-between text-xs text-white/60">
                <span className="truncate">
                  {item.name} ×{item.qty}
                </span>
                <span>฿{item.price}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right amount + method */}
        <div className="text-right shrink-0">
          <div
            className={`text-lg font-semibold tracking-tight ${
              isCash ? "text-[#A6FF00]" : "text-[#00E5FF]"
            }`}
          >
            +฿{amount}
          </div>
          <div
            className={`mt-0.5 text-[11px] font-medium px-2 py-0.5 rounded-full inline-block ${
              isCash
                ? "bg-emerald-500/15 text-emerald-400"
                : "bg-cyan-500/15 text-cyan-400"
            }`}
          >
            {isCash ? "เงินสด" : "โอน QR"}
          </div>
        </div>
      </div>
    </GlassPanel>
  );
}
