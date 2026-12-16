import { useEffect, useRef } from "react";
import { twMerge } from "tailwind-merge";

import { Button } from "@app/components/v3";
import { AnalyticsEvent } from "@app/lib/analytics";

import { formatFreeUsageSummary } from "./free-usage-format";
import { useAgentVaultFreeUsage } from "./useAgentVaultFreeUsage";

export const AgentVaultFreeUsageMeter = () => {
  const hasTrackedView = useRef(false);
  const {
    freeUsage,
    isLimitReached,
    warn,
    canAddPaymentMethod,
    openAddPaymentMethod,
    trackPaywall
  } = useAgentVaultFreeUsage("agent-vault.free-usage-meter");

  const summary = freeUsage ? formatFreeUsageSummary(freeUsage) : "";

  useEffect(() => {
    if (!freeUsage || !warn || hasTrackedView.current) return;
    hasTrackedView.current = true;
    trackPaywall(AnalyticsEvent.PaywallViewed, summary);
  }, [freeUsage, warn, summary, trackPaywall]);

  if (!freeUsage) return null;

  return (
    <>
      {warn && (
        <div className="mb-1 hidden justify-center group-data-[collapsible=icon]:flex">
          <span
            role="img"
            aria-label={`免费 Agent Vault 请求：${summary}`}
            title={summary}
            className={twMerge("size-2 rounded-full bg-warning", isLimitReached && "bg-danger")}
          />
        </div>
      )}
      <div className="mx-2 mb-1 rounded-md border border-border bg-container p-3 group-data-[collapsible=icon]:hidden">
        <div className="flex items-center gap-2">
          <span className="flex-1 text-sm font-medium">免费</span>
          {canAddPaymentMethod && (
            <Button variant="outline" size="xs" onClick={() => openAddPaymentMethod(summary)}>
              添加付款方式
            </Button>
          )}
        </div>
        <div
          role="progressbar"
          aria-label="本月已使用的免费请求数"
          aria-valuemin={0}
          aria-valuemax={freeUsage.limit}
          aria-valuenow={Math.min(freeUsage.used, freeUsage.limit)}
          className="mt-2 h-1 overflow-hidden rounded-full bg-border"
        >
          <div
            className={twMerge(
              "h-full rounded-full bg-product-av",
              warn && "bg-warning",
              isLimitReached && "bg-danger"
            )}
            style={{ width: `${Math.min(freeUsage.used / freeUsage.limit, 1) * 100}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-muted">{summary}</p>
      </div>
    </>
  );
};
