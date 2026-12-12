import { useCallback, useEffect, useState } from "react";
import { BatchBoilCard } from "@/components/batch-boil-card";
import { EcosystemFilterBar } from "@/components/ui/ecosystem-filter-bar";
import { BadgeIcon } from "@/components/ui/badge-icon";
import { useEcosystemFilter } from "@/lib/ecosystem-filter";
import { staffBatchOverview } from "@/lib/batch-api";
import type { BatchOverviewData } from "@/lib/batch-constants";

type Toast = { msg: string; error?: boolean } | null;

export function StaffBoilPanel({
  token,
  staffName,
  canEdit = true,
  onError,
  setToast,
}: {
  token: string;
  staffName: string;
  canEdit?: boolean;
  onError: (e: unknown) => void;
  setToast: (t: Toast) => void;
}) {
  const eco = useEcosystemFilter();
  const [ov, setOv] = useState<BatchOverviewData | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await staffBatchOverview({ data: { token } });
      setOv(data);
    } catch (e) {
      onError(e);
    }
  }, [token, onError]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredBatches = (ov?.batches ?? []).filter((b) => {
    const d = b.at.slice(0, 10);
    return d >= eco.range.fromDate && d <= eco.range.toDate;
  });

  const totalBottles = filteredBatches.reduce((s, b) => s + b.bottlesYield, 0);
  const totalCost = filteredBatches.reduce((s, b) => s + b.totalCost, 0);
  const avgPerBottle = totalBottles > 0 ? Math.round((totalCost / totalBottles) * 100) / 100 : 0;

  return (
    <div className="grid grid-cols-1 min-w-0 gap-4" data-panel="boil">
      <EcosystemFilterBar showBranch showGranularity={false} />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[rgba(0,166,81,0.28)] bg-[#0C1510] p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#94A3B8]">
            <BadgeIcon name="pot-boil" size="xs" />
            <span>หม้อต้มในช่วงเวลา</span>
          </div>
          <p className="mt-1.5 text-2xl font-black text-white">{filteredBatches.length} หม้อ</p>
          <p className="text-[11px] text-[#94A3B8]">{eco.range.label}</p>
        </div>

        <div className="rounded-2xl border border-[rgba(0,166,81,0.28)] bg-[#0C1510] p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#94A3B8]">
            <BadgeIcon name="raw-bottles" size="xs" />
            <span>ผลผลิตขวดรวม</span>
          </div>
          <p className="mt-1.5 text-2xl font-black text-[#A6FF00]">{totalBottles.toLocaleString("th-TH")} ขวด</p>
          <p className="text-[11px] text-[#94A3B8]">เฉลี่ย ฿{avgPerBottle.toLocaleString("th-TH")} / ขวด</p>
        </div>

        <div className="rounded-2xl border border-[rgba(0,166,81,0.28)] bg-[#0C1510] p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[#94A3B8]">
            <BadgeIcon name="ui-ledger" size="xs" />
            <span>ต้นทุนหม้อต้มรวม</span>
          </div>
          <p className="mt-1.5 text-2xl font-black text-[#FFC400]">฿{Math.round(totalCost).toLocaleString("th-TH")}</p>
          <p className="text-[11px] text-[#94A3B8]">เชื่อมสต็อก &amp; บัญชีอัตโนมัติ</p>
        </div>
      </div>

      <BatchBoilCard
        token={token}
        staffName={staffName}
        canEdit={canEdit}
        balances={ov?.pockets}
        preloadedBatches={filteredBatches}
        skipInitialFetch
        onSaved={load}
        onError={onError}
        setToast={setToast}
      />
    </div>
  );
}
