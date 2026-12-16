import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { AuditRetentionUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  Input
} from "@app/components/v3";
import {
  ProjectPermissionAuditLogsActions,
  ProjectPermissionSub,
  useProject,
  useProjectPermission,
  useSubscription
} from "@app/context";
import { isInfisicalCloud } from "@app/helpers/platform";
import { getProjectTitle, isOrgScopedProduct } from "@app/helpers/project";
import { usePopUp, useScopeVariant } from "@app/hooks";
import { useUpdateWorkspaceAuditLogsRetention } from "@app/hooks/api/projects/queries";

const formSchema = z.object({
  auditLogsRetentionDays: z.coerce.number().int().min(0).max(36_500)
});

type TForm = z.infer<typeof formSchema>;

export const AuditLogsRetentionSection = () => {
  const scopeVariant = useScopeVariant();
  const { mutateAsync: updateAuditLogsRetention } = useUpdateWorkspaceAuditLogsRetention();

  const { currentProject } = useProject();
  const { permission } = useProjectPermission();
  const { subscription } = useSubscription();
  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp(["upgradePlan"] as const);

  const {
    control,
    formState: { isSubmitting, isDirty },
    handleSubmit
  } = useForm<TForm>({
    resolver: zodResolver(formSchema),
    values: {
      auditLogsRetentionDays:
        currentProject?.auditLogsRetentionDays ?? subscription?.auditLogsRetentionDays ?? 0
    }
  });

  if (!currentProject) return null;

  // A project value of 0 falls back to the plan, so under a plan with no limit it reads as unlimited.
  const isPlanRetentionUnlimited = subscription?.auditLogsRetentionDays === null;

  const handleAuditLogsRetentionSubmit = async ({ auditLogsRetentionDays }: TForm) => {
    if (!subscription?.auditLogs) {
      handlePopUpOpen("upgradePlan", {
        text: "Configuring audit logs retention can be unlocked if you upgrade to Infisical Pro plan."
      });

      return;
    }

    if (
      subscription?.auditLogsRetentionDays != null &&
      auditLogsRetentionDays > subscription.auditLogsRetentionDays
    ) {
      handlePopUpOpen("upgradePlan", {
        text: "Updating audit logs retention period to a higher value can be unlocked if you upgrade to Infisical Pro plan."
      });

      return;
    }

    await updateAuditLogsRetention({
      auditLogsRetentionDays,
      projectId: currentProject.id
    });

    createNotification({
      text: "审计日志保留期更新成功",
      type: "success"
    });
  };

  // Retention is only configurable on dedicated and self-hosted instances.
  if (isInfisicalCloud()) return null;

  const canEdit = permission.can(
    ProjectPermissionAuditLogsActions.Edit,
    ProjectPermissionSub.AuditLogs
  );
  return (
    <>
      <form onSubmit={handleSubmit(handleAuditLogsRetentionSubmit)} autoComplete="off">
        <Card>
          <CardHeader>
            <CardTitle>审计日志保留</CardTitle>
            <CardDescription>
              {isOrgScopedProduct(currentProject.type)
                ? `设置保留您的 ${getProjectTitle(currentProject.type)} 审计日志的天数。`
                : "设置保留项目审计日志的天数。"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Controller
              control={control}
              defaultValue={0}
              name="auditLogsRetentionDays"
              render={({ field, fieldState: { error } }) => (
                <Field className="max-w-xs" data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="audit-logs-retention-days">天数</FieldLabel>
                  <Input
                    id="audit-logs-retention-days"
                    {...field}
                    value={isPlanRetentionUnlimited && !field.value ? "" : field.value}
                    placeholder={isPlanRetentionUnlimited ? "无限" : undefined}
                    type="number"
                    min={1}
                    step={1}
                    disabled={!canEdit}
                    isError={Boolean(error)}
                  />
                  {isPlanRetentionUnlimited && (
                    <FieldDescription>
                      留空将使用您方案的保留策略（无保留期限限制）。
                    </FieldDescription>
                  )}
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />
          </CardContent>
          <CardFooter className="justify-end">
            <Button
              variant={scopeVariant}
              size="sm"
              type="submit"
              isPending={isSubmitting}
              isDisabled={!canEdit || !isDirty}
            >
              保存更改
            </Button>
          </CardFooter>
        </Card>
      </form>
      <UpgradeGate
        paywallKey="project.audit-logs-retention"
        isOpen={popUp.upgradePlan.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
        intent={{
          ...AuditRetentionUpgradeIntent,
          isEnterpriseFeature: false
        }}
      />
    </>
  );
};
