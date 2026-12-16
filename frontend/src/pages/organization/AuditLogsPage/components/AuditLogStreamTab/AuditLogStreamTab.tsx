import { PlusIcon } from "lucide-react";

import { AuditLogStreamsUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge
} from "@app/components/v3";
import {
  OrgPermissionAuditLogsActions,
  OrgPermissionSubjects,
  useSubscription
} from "@app/context";
import { withPermission } from "@app/hoc";
import { usePopUp, useScopeVariant } from "@app/hooks";

import { AddAuditLogStreamModal, AuditLogStreamAlertAction } from "./components";
import { AuditLogStreamTable } from "./components/AuditLogStreamTable";

export const AuditLogStreamsTab = withPermission(
  () => {
    const { subscription } = useSubscription();
    const scopeVariant = useScopeVariant();

    const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
      "auditLogStreamForm",
      "upgradePlan"
    ] as const);

    return (
      <>
        <Card>
          <CardHeader>
            <CardTitle>
              审计日志流
              <DocumentationLinkBadge href="https://infisical.com/docs/documentation/platform/audit-log-streams/audit-log-streams" />
            </CardTitle>
            <CardDescription>
              通过 HTTP 将 Infisical 审计日志发送至外部日志提供商
            </CardDescription>
            <CardAction className="flex items-center gap-2">
              <AuditLogStreamAlertAction />
              <OrgPermissionCan
                I={OrgPermissionAuditLogsActions.Edit}
                a={OrgPermissionSubjects.AuditLogStreams}
              >
                {(isAllowed) => (
                  <Button
                    variant={scopeVariant}
                    isDisabled={!isAllowed}
                    onClick={() => {
                      if (subscription && !subscription?.auditLogStreams) {
                        handlePopUpOpen("upgradePlan", {
                          isEnterpriseFeature: true
                        });
                        return;
                      }
                      handlePopUpOpen("auditLogStreamForm");
                    }}
                  >
                    <PlusIcon />
                    添加日志流
                  </Button>
                )}
              </OrgPermissionCan>
            </CardAction>
          </CardHeader>
          <CardContent>
            <AuditLogStreamTable />
          </CardContent>
        </Card>
        <AddAuditLogStreamModal
          isOpen={popUp.auditLogStreamForm.isOpen}
          onOpenChange={(isOpen) => handlePopUpToggle("auditLogStreamForm", isOpen)}
        />
        <UpgradeGate
          paywallKey="organization.audit-log-stream"
          isOpen={popUp.upgradePlan.isOpen}
          onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
          intent={{
            ...AuditLogStreamsUpgradeIntent,
            isEnterpriseFeature: Boolean(popUp.upgradePlan.data?.isEnterpriseFeature)
          }}
        />
      </>
    );
  },
  {
    action: OrgPermissionAuditLogsActions.Read,
    subject: OrgPermissionSubjects.AuditLogStreams,
    accessRestrictedMode: "dialog"
  }
);
