import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { CircleXIcon, TriangleAlertIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  AccessRestrictedDialog,
  Alert,
  AlertDescription,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Field,
  FieldContent,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  Spinner
} from "@app/components/v3";
import { useProject, useProjectPermission } from "@app/context";
import { usePopUp } from "@app/hooks";
import { projectKeys, useGetWorkspaceById, useMigrateProjectToV3 } from "@app/hooks/api";
import { ProjectVersion } from "@app/hooks/api/projects/types";
import { ProjectMembershipRole } from "@app/hooks/api/roles/types";

enum ProjectUpgradeStatus {
  InProgress = "IN_PROGRESS",
  // Completed -> Will be null if completed. So a completed status is not needed
  Failed = "FAILED"
}

const formSchema = z.object({
  isCLIChecked: z.literal(true),
  isOperatorChecked: z.literal(true),
  shouldCloseOpenApprovals: z.literal(true)
});

export const SecretV2MigrationSection = () => {
  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp(["migrationInfo"] as const);
  const { currentProject } = useProject();
  const queryClient = useQueryClient();
  const { data: workspaceDetails, refetch } = useGetWorkspaceById(
    // if v3 no need to fetch
    currentProject?.version === ProjectVersion.V3 ? "" : currentProject?.id || "",
    {
      refetchInterval:
        currentProject?.upgradeStatus === ProjectUpgradeStatus.InProgress ? 2000 : false
    }
  );
  const { hasProjectRole } = useProjectPermission();
  const migrateProjectToV3 = useMigrateProjectToV3();
  const {
    handleSubmit,
    control,
    reset,
    formState: { isSubmitting, isValid }
  } = useForm({ resolver: zodResolver(formSchema), mode: "onChange" });
  useEffect(() => {
    if (!popUp.migrationInfo.isOpen) {
      reset();
    }
  }, [popUp.migrationInfo.isOpen]);

  const isProjectUpgraded = workspaceDetails?.version === ProjectVersion.V3;

  useEffect(() => {
    if (isProjectUpgraded && migrateProjectToV3.data) {
      createNotification({ type: "success", text: "项目升级已成功完成" });
      migrateProjectToV3.reset();
      queryClient.invalidateQueries({
        queryKey: projectKeys.getAllUserProjects()
      });
    }
  }, [isProjectUpgraded, Boolean(migrateProjectToV3.data)]);

  if (isProjectUpgraded || currentProject?.version === ProjectVersion.V3) return null;

  const isUpgrading = workspaceDetails?.upgradeStatus === ProjectUpgradeStatus.InProgress;
  const didProjectUpgradeFailed = workspaceDetails?.upgradeStatus === ProjectUpgradeStatus.Failed;

  const handleMigrationSecretV2 = async () => {
    handlePopUpToggle("migrationInfo");
    await migrateProjectToV3.mutateAsync({ projectId: currentProject?.id || "" });
    refetch();
    createNotification({
      text: "项目升级已开始",
      type: "success"
    });
  };

  const isAdmin = hasProjectRole(ProjectMembershipRole.Admin);
  return (
    <div className="flex w-full flex-col gap-3">
      {isUpgrading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-page/80 backdrop-blur-sm">
          <Spinner size="lg" label="正在升级密钥引擎" />
          <div className="ml-4 flex flex-col gap-1 text-foreground">
            <div className="text-3xl font-medium">请稍候</div>
            <span>正在升级密钥引擎...</span>
          </div>
        </div>
      )}
      <AccessRestrictedDialog
        title="升级您的密钥引擎以查看项目仪表板。"
        subtitle={null}
        description={
          <>
            <p>
              您现有的密钥获取工作流将继续正常运作。要在 UI 中查看密钥，请升级项目的密钥引擎。
            </p>
            <p>
              升级耗时 1–2 分钟，无需停机，可提供高达 10× 的性能提升，并支持使用您自己的 KMS 提供商。
            </p>
          </>
        }
        badgeIcon={<TriangleAlertIcon />}
        badgeLabel="Upgrade Required"
        docsUrl={null}
        showGoBack={false}
        action={
          <Button
            variant="project"
            onClick={() => handlePopUpOpen("migrationInfo")}
            isDisabled={!isAdmin || isUpgrading}
            isPending={migrateProjectToV3.isPending}
            isFullWidth
          >
            {isAdmin ? "升级密钥引擎" : "升级需要管理员权限"}
          </Button>
        }
      />
      {didProjectUpgradeFailed && (
        <Alert variant="danger">
          <CircleXIcon />
          <AlertDescription>
            密钥引擎升级失败。如需帮助，请联系 Infisical 支持团队。
          </AlertDescription>
        </Alert>
      )}
      <Dialog
        open={popUp.migrationInfo.isOpen}
        onOpenChange={(open) => handlePopUpToggle("migrationInfo", open)}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>升级清单</DialogTitle>
            <DialogDescription>
              为确保平稳过渡，请在升级此项目前确认满足以下要求。
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit(handleMigrationSecretV2)} className="flex flex-col gap-6">
            <FieldSet>
              <FieldLegend className="sr-only">升级要求</FieldLegend>
              <FieldGroup>
                <Controller
                  control={control}
                  name="isCLIChecked"
                  defaultValue={false}
                  render={({ field: { onBlur, value, onChange }, fieldState: { error } }) => (
                    <Field orientation="horizontal" data-invalid={Boolean(error)}>
                      <Checkbox
                        id="is-cli-checked"
                        variant="project"
                        isChecked={value}
                        onCheckedChange={(checked) => onChange(checked === true)}
                        onBlur={onBlur}
                        isError={Boolean(error)}
                      />
                      <FieldContent>
                        <FieldLabel htmlFor="is-cli-checked" className="cursor-pointer" size="sm">
                          Infisical CLI 版本为 v0.25.0 或更高。
                        </FieldLabel>
                        <FieldError>
                          {error && "请在升级前确认此要求。"}
                        </FieldError>
                      </FieldContent>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="isOperatorChecked"
                  defaultValue={false}
                  render={({ field: { onBlur, value, onChange }, fieldState: { error } }) => (
                    <Field orientation="horizontal" data-invalid={Boolean(error)}>
                      <Checkbox
                        id="is-operator-checked"
                        variant="project"
                        isChecked={value}
                        onCheckedChange={(checked) => onChange(checked === true)}
                        onBlur={onBlur}
                        isError={Boolean(error)}
                      />
                      <FieldContent>
                        <FieldLabel
                          htmlFor="is-operator-checked"
                          className="cursor-pointer"
                          size="sm"
                        >
                          Infisical Kubernetes Operator 版本为 v0.7.0 或更高。
                        </FieldLabel>
                        <FieldError>
                          {error && "请在升级前确认此要求。"}
                        </FieldError>
                      </FieldContent>
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="shouldCloseOpenApprovals"
                  defaultValue={false}
                  render={({ field: { onBlur, value, onChange }, fieldState: { error } }) => (
                    <Field orientation="horizontal" data-invalid={Boolean(error)}>
                      <Checkbox
                        id="is-approvals-checked"
                        variant="project"
                        isChecked={value}
                        onCheckedChange={(checked) => onChange(checked === true)}
                        onBlur={onBlur}
                        isError={Boolean(error)}
                      />
                      <FieldContent>
                        <FieldLabel
                          htmlFor="is-approvals-checked"
                          className="cursor-pointer"
                          size="sm"
                        >
                          关闭/合并所有未处理的审批/访问请求。
                        </FieldLabel>
                        <FieldError>
                          {error && "请在升级前确认此要求。"}
                        </FieldError>
                      </FieldContent>
                    </Field>
                  )}
                />
              </FieldGroup>
            </FieldSet>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => handlePopUpToggle("migrationInfo")}
              >
                取消
              </Button>
              <Button
                type="submit"
                variant="project"
                isDisabled={!isValid || isSubmitting}
                isPending={isSubmitting}
              >
                确认升级
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
