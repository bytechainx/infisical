import { useMemo, useState } from "react";
import { Alert, AlertDescription } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Stack } from "@infisical/cipher/ui/layout";
import { SettingsCard, useAutosave } from "@infisical/cipher/ui/settings-card";
import { Switch } from "@infisical/cipher/ui/switch";

import { CrossProjectSecretSharingUpgradeIntent } from "@app/components/license/UpgradeGate/upgrade-intents";
import type { Organization } from "@app/hooks/api/organization/types";

import { saved } from "../../../access/toast";
import { RESTRICTED } from "../../../access/ui";
import { useV4Adapter } from "../../../data/adapters";
import { useUpgradeGate } from "../../../license";

type Policies = { blockDuplicates: boolean; crossProjectSharing: boolean };

export const PoliciesCard = ({
  organization,
  canEdit,
  crossProjectSharingLicensed
}: {
  organization: Organization;
  canEdit: boolean;
  crossProjectSharingLicensed: boolean;
}) => {
  const updateOrganization = useV4Adapter("org").useUpdateOrganization();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const [confirmingDisable, setConfirmingDisable] = useState(false);
  const blockDuplicates = organization.blockDuplicateSecretSyncDestinations ?? false;
  const crossProjectSharing = organization.allowCrossProjectSecretSharing ?? false;
  const stored = useMemo(
    () => ({ blockDuplicates, crossProjectSharing }),
    [blockDuplicates, crossProjectSharing]
  );
  const { value, save, status, pending } = useAutosave<Policies>({
    value: stored,
    errorMessage: "无法更新密钥管理策略。请重试。",
    onSave: async (next) => {
      await updateOrganization.mutateAsync({
        orgId: organization.id,
        blockDuplicateSecretSyncDestinations: next.blockDuplicates,
        allowCrossProjectSecretSharing: next.crossProjectSharing
      });
      if (next.blockDuplicates !== stored.blockDuplicates)
        saved(
          next.blockDuplicates
            ? "Duplicate secret sync destinations are now blocked"
            : "Duplicate secret sync destinations are now allowed"
        );
      else
        saved(
          next.crossProjectSharing
            ? "Cross-project secret sharing enabled"
            : "Cross-project secret sharing disabled"
        );
    }
  });
  const disabledReason = canEdit ? undefined : RESTRICTED;

  return (
    <>
      <SettingsCard title="策略" saveStatus={status}>
        <Stack gap={16}>
          <Switch
            layout="row"
            label="唯一密钥同步目标"
            description="每个目标仅可供一个密钥同步使用，以避免同步之间相互覆盖。"
            checked={value.blockDuplicates}
            disabled={pending}
            disabledReason={disabledReason}
            onCheckedChange={(checked) => save({ ...value, blockDuplicates: checked })}
          />
          <Switch
            layout="row"
            label="跨项目密钥共享"
            description="密钥导入和引用可以指向此组织中其他项目的文件夹和密钥。"
            checked={value.crossProjectSharing}
            disabled={pending}
            disabledReason={disabledReason}
            onCheckedChange={(checked) => {
              if (!checked) {
                setConfirmingDisable(true);
                return;
              }
              if (!crossProjectSharingLicensed) {
                openUpgradeGate({
                  intent: CrossProjectSecretSharingUpgradeIntent,
                  paywallKey: "organization.product-settings"
                });
                return;
              }
              save({ ...value, crossProjectSharing: true });
            }}
          />
        </Stack>
      </SettingsCard>
      <AlertDialog open={confirmingDisable} onOpenChange={setConfirmingDisable}>
        <AlertDialogContent tone="danger">
          <AlertDialogHeader>
            <AlertDialogTitle>禁用跨项目密钥共享？</AlertDialogTitle>
            <AlertDialogDescription>
              此组织中的项目将无法再相互共享密钥。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Alert tone="warn">
            <AlertDescription>
              指向其他项目的密钥导入和引用将停止解析，这可能会导致依赖它们的密钥同步和集成中断。
            </AlertDescription>
          </Alert>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => save({ ...value, crossProjectSharing: false })}
            >
              禁用
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {upgradeGate}
    </>
  );
};
