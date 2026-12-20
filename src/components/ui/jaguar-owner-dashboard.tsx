/**
 * Temporary restore — full dashboard content is being restored via follow-up commit.
 * This replaces the invalid SEE_LOCAL / LOADING placeholders so the app can parse.
 */
"use client";

import { StaffOverviewRadial } from "@/components/StaffOverviewRadial";

export type JaguarOwnerDashboardProps = Record<string, unknown>;

export function JaguarOwnerDashboard(_props: JaguarOwnerDashboardProps) {
  return (
    <div className="min-h-screen bg-[#050816] p-4 text-white">
      <div className="mx-auto max-w-[420px]">
        <p className="mb-2 text-center text-[11px] font-semibold text-[#FFC400]">
          โหมดกู้ชั่วคราว — กำลังคืน dashboard เต็ม
        </p>
        <StaffOverviewRadial
          writeEnabled={false}
          totalSales={0}
          cashSales={0}
          transferSales={0}
          billCount={0}
          netProfit={null}
          salesPeriodLabel="—"
          profitPeriodLabel="—"
          drawerTotal={null}
          safeTotal={null}
        />
      </div>
    </div>
  );
}

export default JaguarOwnerDashboard;
