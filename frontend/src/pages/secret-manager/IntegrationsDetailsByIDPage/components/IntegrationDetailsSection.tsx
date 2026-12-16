import { faCalendarCheck, faCheckCircle, faCircleXmark } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { format } from "date-fns";
import { twMerge } from "tailwind-merge";

import { TIntegrationWithEnv } from "@app/hooks/api/integrations/types";

import { integrationSlugNameMapping } from "../IntegrationsDetailsByIDPage.utils";

type Props = {
  integration: TIntegrationWithEnv;
};

export const IntegrationDetailsSection = ({ integration }: Props) => {
  return (
    <div>
      <div className="w-full rounded-lg border border-border-control bg-surface-base p-4">
        <div className="flex items-center justify-between border-b border-border-emphasis pb-4">
          <h3 className="text-lg font-normal text-foreground">集成详情</h3>
        </div>
        <div className="mt-4">
          <div className="space-y-3">
            <div>
              <p className="text-sm font-medium text-label">名称</p>
              <p className="text-sm text-label">
                {integrationSlugNameMapping[integration.integration]}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-label">同步状态</p>
              <div className="flex items-center">
                <p
                  className={twMerge(
                    "mr-2 text-sm font-medium",
                    integration.isSynced ? "text-success" : "text-danger"
                  )}
                >
                  {integration.isSynced ? "已同步" : "未同步"}
                </p>
                <FontAwesomeIcon
                  size="sm"
                  className={twMerge(integration.isSynced ? "text-success" : "text-danger")}
                  icon={integration.isSynced ? faCheckCircle : faCircleXmark}
                />
              </div>
            </div>
            {integration.lastUsed && (
              <div>
                <p className="text-sm font-medium text-label">最近一次成功同步</p>
                <div className="flex items-center gap-2 text-sm text-label">
                  {format(new Date(integration.lastUsed), "yyyy-MM-dd, hh:mm aaa")}
                  <FontAwesomeIcon icon={faCalendarCheck} className="pt-0.5 pr-2 text-sm" />
                </div>
              </div>
            )}

            <div>
              {!integration.isSynced && integration.syncMessage && (
                <>
                  <p className="text-sm font-medium text-label">最近同步错误</p>
                  <p className="text-sm text-label">{integration.syncMessage}</p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
