import { useState } from "react";
import { subject } from "@casl/ability";
import { RefreshCwIcon } from "lucide-react";

import {
  CertificateRevocationListsUpgradeIntent,
  useUpgradeGate
} from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import { ProjectPermissionCan } from "@app/components/permissions";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  ProjectPermissionCertificateAuthorityActions,
  ProjectPermissionSub,
  useSubscription
} from "@app/context";
import { CaStatus, CaType, useGetCa, useGetCaCrls, useRegenerateCaCrl } from "@app/hooks/api";
import { TInternalCertificateAuthority } from "@app/hooks/api/ca/types";

import { CaCrlsTable } from "./CaCrlsTable";

type Props = {
  caId: string;
};

export const CaCrlsSection = ({ caId }: Props) => {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const { subscription } = useSubscription();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const { data } = useGetCa({ caId, type: CaType.INTERNAL });
  const ca = data as TInternalCertificateAuthority | undefined;
  const { data: caCrls } = useGetCaCrls(caId);
  const regenerateCaCrl = useRegenerateCaCrl();

  if (!ca) return null;

  const caNotAfter = ca.configuration.notAfter;
  let regenerateBlockedReason: string | undefined;
  if (ca.status === CaStatus.PENDING_CERTIFICATE) {
    regenerateBlockedReason = "This CA has no certificate yet. Add one before regenerating the CRL";
  } else if (caNotAfter && new Date(caNotAfter) <= new Date()) {
    regenerateBlockedReason = "Renew this expired CA to regenerate the CRL";
  }

  const handleRegenerateClick = () => {
    if (!subscription.caCrl) {
      openUpgradeGate({
        intent: {
          ...CertificateRevocationListsUpgradeIntent,
          upgradeLabel: "Unlock CRL Regeneration",
          title: "重新生成 CRL",
          description:
            "按需重新生成 CRL 包含在企业版套餐中。请查看套餐以继续。"
        },
        paywallKey: "cert-manager.ca-crl-regenerate"
      });
      return;
    }
    setIsConfirmOpen(true);
  };

  const handleConfirm = () =>
    regenerateCaCrl.mutate(
      { caId },
      {
        onSuccess: () => {
          createNotification({ text: "CRL 已重新生成", type: "success" });
          setIsConfirmOpen(false);
        }
      }
    );

  return (
    <>
      <Card className="w-full">
        <CardHeader className="border-b">
          <CardTitle>CA 证书吊销列表 (CRL)</CardTitle>
          <CardDescription>每个 CRL 都会在过期前自动重新生成</CardDescription>
          {Boolean(caCrls?.length) && (
            <CardAction>
              <ProjectPermissionCan
                I={ProjectPermissionCertificateAuthorityActions.Edit}
                a={subject(ProjectPermissionSub.CertificateAuthorities, { name: ca.name })}
              >
                {(isAllowed) => (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
                      <span tabIndex={0}>
                        <Button
                          variant="outline"
                          size="xs"
                          isDisabled={!isAllowed || Boolean(regenerateBlockedReason)}
                          onClick={handleRegenerateClick}
                        >
                          <RefreshCwIcon />
                          重新生成 CRL
                        </Button>
                      </span>
                    </TooltipTrigger>
                    {!isAllowed && (
                      <TooltipContent side="left">
                        您无权编辑此 CA
                      </TooltipContent>
                    )}
                    {isAllowed && regenerateBlockedReason && (
                      <TooltipContent side="left">{regenerateBlockedReason}</TooltipContent>
                    )}
                  </Tooltip>
                )}
              </ProjectPermissionCan>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          <CaCrlsTable caId={caId} caName={ca.name} />
        </CardContent>
      </Card>

      <AlertDialog
        open={isConfirmOpen}
        isPending={regenerateCaCrl.isPending}
        onOpenChange={setIsConfirmOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>重新生成 CRL</AlertDialogTitle>
            <AlertDialogDescription>
              包含当前已吊销证书列表的新 CRL 将替换同一 URL 处的旧列表。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <Button
              variant="project"
              size="sm"
              isPending={regenerateCaCrl.isPending}
              onClick={handleConfirm}
            >
              重新生成 CRL
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {upgradeGate}
    </>
  );
};
