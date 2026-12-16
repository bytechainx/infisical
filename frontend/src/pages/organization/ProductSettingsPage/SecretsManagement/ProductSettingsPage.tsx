import { useState } from "react";
import { KeyRound, TriangleAlertIcon } from "lucide-react";

import {
  CrossProjectSecretSharingUpgradeIntent,
  useUpgradeGate
} from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Alert,
  AlertDescription,
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldTitle,
  Toggle
} from "@app/components/v3";
import { PageHeader } from "@app/components/v3/platform";
import {
  OrgPermissionActions,
  OrgPermissionSubjects,
  useOrganization,
  useSubscription
} from "@app/context";
import { useUpdateOrg } from "@app/hooks/api/organization/queries";
import { ProjectType } from "@app/hooks/api/projects/types";

import { HoneyTokenSection } from "./honey-token-config/HoneyTokenSection";
import { ProjectTemplatesSection } from "./project-templates/ProjectTemplatesSection";

export const ProductSettingsPage = () => {
  const { currentOrg } = useOrganization();
  const { mutateAsync: updateOrg, isPending } = useUpdateOrg();
  const { subscription } = useSubscription();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const [isDisableSharingConfirmOpen, setIsDisableSharingConfirmOpen] = useState(false);

  const handleToggle = async (state: boolean) => {
    if (!currentOrg?.id) return;

    await updateOrg({
      orgId: currentOrg.id,
      blockDuplicateSecretSyncDestinations: state
    });

    createNotification({
      text: `已成功 ${state ? "enabled" : "disabled"} 此组织的重复密钥同步目标拦截`,
      type: "success"
    });
  };

  const handleCrossProjectSharingToggle = async (state: boolean) => {
    if (!currentOrg?.id) return;

    if (state && !subscription?.crossProjectSecretSharing) {
      openUpgradeGate({
        intent: CrossProjectSecretSharingUpgradeIntent,
        paywallKey: "organization.product-settings"
      });
      return;
    }

    await updateOrg({
      orgId: currentOrg.id,
      allowCrossProjectSecretSharing: state
    });

    createNotification({
      text: `已成功 ${state ? "enabled" : "disabled"} 此组织的跨项目密钥共享`,
      type: "success"
    });
  };

  return (
    <>
      <PageTitle title="产品设置" />
      <link rel="icon" href="/infisical.ico" />
      <div>
        <div className="mx-auto w-full max-w-8xl bg-page text-foreground-inverse">
          <PageHeader
            scope={ProjectType.SecretManager}
            title="产品设置"
            description="为密钥管理项目配置组织级设置。"
          />
          <div className="flex flex-col gap-4 pb-8">
            <Card>
              <CardHeader>
                <CardTitle>
                  <KeyRound className="size-4 text-accent" />
                  策略
                </CardTitle>
                <CardDescription>
                  为密钥管理配置组织级策略。
                </CardDescription>
              </CardHeader>
              <CardContent>
                <FieldGroup>
                  <Field orientation="horizontal">
                    <FieldContent>
                      <FieldTitle>唯一密钥同步目标策略</FieldTitle>
                      <FieldDescription>
                        启用后，确保每个目标位置仅能被一个密钥同步配置使用，从而防止潜在的冲突或覆盖。
                      </FieldDescription>
                    </FieldContent>
                    <OrgPermissionCan
                      I={OrgPermissionActions.Edit}
                      a={OrgPermissionSubjects.Settings}
                    >
                      {(isAllowed) => (
                        <Toggle
                          id="block-duplicate-secret-sync-destinations"
                          variant="project"
                          checked={currentOrg?.blockDuplicateSecretSyncDestinations ?? false}
                          onCheckedChange={(value) => handleToggle(value)}
                          disabled={!isAllowed || isPending}
                        />
                      )}
                    </OrgPermissionCan>
                  </Field>
                  <Field orientation="horizontal">
                    <FieldContent>
                      <FieldTitle>跨项目密钥共享</FieldTitle>
                      <FieldDescription>
                        启用后，允许密钥导入和密钥引用指向同一组织内其他项目的文件夹和密钥。
                      </FieldDescription>
                    </FieldContent>
                    <OrgPermissionCan
                      I={OrgPermissionActions.Edit}
                      a={OrgPermissionSubjects.Settings}
                    >
                      {(isAllowed) => (
                        <Toggle
                          id="allow-cross-project-secret-sharing"
                          variant="project"
                          checked={currentOrg?.allowCrossProjectSecretSharing ?? false}
                          onCheckedChange={(value) => {
                            if (!value) {
                              setIsDisableSharingConfirmOpen(true);
                              return;
                            }
                            handleCrossProjectSharingToggle(value);
                          }}
                          disabled={!isAllowed || isPending}
                        />
                      )}
                    </OrgPermissionCan>
                  </Field>
                </FieldGroup>
              </CardContent>
            </Card>
            <HoneyTokenSection />
            <OrgPermissionCan
              I={OrgPermissionActions.Read}
              a={OrgPermissionSubjects.ProjectTemplates}
            >
              {(isAllowed) => isAllowed && <ProjectTemplatesSection />}
            </OrgPermissionCan>
          </div>
        </div>
      </div>
      <AlertDialog open={isDisableSharingConfirmOpen} onOpenChange={setIsDisableSharingConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>禁用跨项目密钥共享？</AlertDialogTitle>
            <AlertDialogDescription>
              此组织中的项目将无法再相互共享密钥。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Alert variant="warning">
            <TriangleAlertIcon />
            <AlertDescription>
              指向其他项目的现有密钥导入和密钥引用将停止解析，这可能会破坏依赖它们的密钥同步和其他集成。
            </AlertDescription>
          </Alert>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="danger"
              onClick={() => handleCrossProjectSharingToggle(false)}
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
