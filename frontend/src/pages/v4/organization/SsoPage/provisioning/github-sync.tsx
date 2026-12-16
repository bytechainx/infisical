import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { Detail, DetailLabel, DetailValue } from "@infisical/cipher/ui/detail";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { toast as v4Toast } from "@infisical/cipher/ui/sonner";
import { Switch } from "@infisical/cipher/ui/switch";
import { SmallText, Text } from "@infisical/cipher/ui/text";
import { z } from "zod";

import { GithubSyncUpgradeIntent } from "@app/components/license/UpgradeGate/capability-upgrade-intents";
import {
  OrgPermissionActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import type { TGithubOrgSyncConfig } from "@app/hooks/api/githubOrgSyncConfig/types";

import { useOrgId, useOrgPermission } from "../../../access/permissions";
import { failed, saved } from "../../../access/toast";
import { Gate } from "../../../access/ui";
import { ProviderLabel } from "../../../components/provider-label";
import { useV4Adapter } from "../../../data/adapters";
import { useUpgradeGate } from "../../../license";

const schema = z.object({
  githubOrgName: z.string(),
  githubOrgAccessToken: z.string().optional()
});

type FormData = z.infer<typeof schema>;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

const GithubOrgSyncConfigDialog = ({
  data,
  open,
  onOpenChange
}: {
  data?: TGithubOrgSyncConfig;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const sso = useV4Adapter("sso");
  const createConfig = sso.useCreateGithubOrgSyncConfig();
  const updateConfig = sso.useUpdateGithubOrgSyncConfig();
  const deleteConfig = sso.useDeleteGithubOrgSyncConfig();
  const [deleting, setDeleting] = useState(false);
  const isUpdate = Boolean(data);
  const {
    control,
    handleSubmit,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    values: data ? { githubOrgName: data.githubOrgName, githubOrgAccessToken: "" } : undefined
  });

  const onSubmit = async ({ githubOrgName, githubOrgAccessToken }: FormData) => {
    try {
      if (isUpdate) {
        await updateConfig.mutateAsync({ githubOrgName, githubOrgAccessToken });
        saved("GitHub organization sync updated");
      } else {
        await createConfig.mutateAsync({ githubOrgName, githubOrgAccessToken, isActive: false });
        saved("GitHub organization sync created");
      }
      onOpenChange(false);
    } catch (error) {
      failed(`Failed to ${isUpdate ? "update" : "create"} GitHub organization sync`, error);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent pending={isSubmitting}>
          <form onSubmit={handleSubmit(onSubmit)}>
            <DialogHeader>
              <DialogTitle>
                <ProviderLabel kind="app-connection" value={AppConnection.GitHub}>
                  管理 GitHub 组织同步
                </ProviderLabel>
              </DialogTitle>
              <DialogDescription>将您的 GitHub 团队同步至 Infisical 用户组。</DialogDescription>
            </DialogHeader>
            <Stack gap={16}>
              <Controller
                control={control}
                defaultValue=""
                name="githubOrgName"
                render={({ field, fieldState: { error } }) => (
                  <Field label="GitHub 组织名称" error={error?.message}>
                    <Input placeholder="示例" invalid={Boolean(error)} {...field} />
                  </Field>
                )}
              />
              <Controller
                control={control}
                defaultValue=""
                name="githubOrgAccessToken"
                render={({ field, fieldState: { error } }) => (
                  <Field
                    label="GitHub 访问令牌"
                    optional
                    description="手动同步所需。令牌需要 read:org 作用域。"
                    error={error?.message}
                  >
                    <Input
                      type="password"
                      mono
                      autoComplete="off"
                      placeholder="ghp_xxxxxxxxxxxx"
                      invalid={Boolean(error)}
                      {...field}
                    />
                  </Field>
                )}
              />
            </Stack>
            <DialogFooter>
              {isUpdate && (
                <Button
                  type="button"
                  variant="destructive"
                  className="mr-auto"
                  onClick={() => setDeleting(true)}
                >
                  删除
                </Button>
              )}
              <DialogClose asChild>
                <Button type="button" variant="outline">
                  取消
                </Button>
              </DialogClose>
              <Button type="submit" loading={isSubmitting}>
                {isUpdate ? "更新" : "配置"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <AlertDialog open={deleting} onOpenChange={setDeleting}>
        <AlertDialogContent tone="danger" pending={deleteConfig.isPending}>
          <AlertDialogHeader>
            <AlertDialogTitle>确定要删除 GitHub 组织同步吗？</AlertDialogTitle>
            <AlertDialogDescription>
              组织成员将不再从 GitHub 团队同步其用户组。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                variant="destructive"
                loading={deleteConfig.isPending}
                onClick={async (event) => {
                  event.preventDefault();
                  try {
                    await deleteConfig.mutateAsync();
                    setDeleting(false);
                    onOpenChange(false);
                    saved("GitHub organization sync deleted");
                  } catch (error) {
                    failed("Failed to remove GitHub organization sync", error);
                  }
                }}
              >
                删除
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export const GithubOrgSync = () => {
  const orgId = useOrgId();
  const sso = useV4Adapter("sso");
  const { permission } = useOrgPermission();
  const { data: entitlements, isPending: isSubscriptionPending } = sso.useSubscription(orgId);
  const isEntitled = Boolean(entitlements?.githubOrgSync);
  const config = sso.useGithubOrgSyncConfig({ enabled: isEntitled });
  const updateConfig = sso.useUpdateGithubOrgSyncConfig();
  const syncAllTeams = sso.useSyncAllGithubTeams();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const [configuring, setConfiguring] = useState(false);

  const isPending = isEntitled && config.isPending;
  const data = !isPending && !config.error ? config.data : undefined;
  const canRead = permission.can(OrgPermissionActions.Read, OrgPermissionSubjects.GithubOrgSync);
  const canEdit = permission.can(OrgPermissionActions.Edit, OrgPermissionSubjects.GithubOrgSync);
  const canSync = permission.can(
    OrgPermissionActions.Edit,
    OrgPermissionSubjects.GithubOrgSyncManual
  );

  const handleBulkSync = async () => {
    let result;
    try {
      result = await syncAllTeams.mutateAsync();
    } catch (error) {
      failed("Failed to sync GitHub teams", error);
      return;
    }
    const details = [];
    if (result.createdTeams.length > 0) {
      details.push(`${plural(result.createdTeams.length, "new team")} created`);
    }
    if (result.updatedTeams.length > 0) {
      details.push(`${plural(result.updatedTeams.length, "team")} updated`);
    }
    if (result.removedMemberships > 0) {
      details.push(`${plural(result.removedMemberships, "membership")} removed`);
    }
    const summary = details.length > 0 ? `${details.join(", ")}.` : undefined;
    if (result.errors && result.errors.length > 0) {
      v4Toast.warning("GitHub team sync completed with warnings", {
        description: [summary, result.errors.join(" ")].filter(Boolean).join(" ")
      });
      return;
    }
    v4Toast.success("GitHub teams synced", { description: summary });
  };

  return (
    <>
      <Card
        variant="framed"
        title={
          <ProviderLabel kind="app-connection" value={AppConnection.GitHub}>
            GitHub 组织同步
          </ProviderLabel>
        }
        action={
          <Button
            variant="outline"
            loading={isPending || isSubscriptionPending}
            disabledReason={
              canRead ? undefined : "You need permission to read GitHub organization sync."
            }
            onClick={() =>
              isEntitled
                ? setConfiguring(true)
                : openUpgradeGate({
                    intent: { ...GithubSyncUpgradeIntent, isEnterpriseFeature: true },
                    paywallKey: "organization.org-github-sync"
                  })
            }
          >
            配置
          </Button>
        }
      >
        {isPending || data ? (
          <Stack gap={16}>
            <Detail>
              <DetailLabel>组织</DetailLabel>
              <DetailValue>
                {isPending ? <Skeleton className="h-5 w-40" /> : data?.githubOrgName}
              </DetailValue>
            </Detail>
            {data && (
              <Gate
                allowed={canEdit}
                reason="You need permission to edit GitHub organization sync."
              >
                <Switch
                  layout="row"
                  label="启用 GitHub 同步"
                  description="从 GitHub 团队预配和取消预配用户组。"
                  checked={Boolean(data.isActive)}
                  disabled={!canEdit || updateConfig.isPending}
                  onChange={async (isActive) => {
                    try {
                      await updateConfig.mutateAsync({ isActive });
                      saved(`GitHub sync ${isActive ? "enabled" : "disabled"}`);
                    } catch (error) {
                      failed(`Failed to ${isActive ? "enable" : "disable"} GitHub sync`, error);
                    }
                  }}
                />
              </Gate>
            )}
            {data?.isActive && (
              <Inline gap={16} align="center" justify="between">
                <Stack gap={4}>
                  <Text>立即同步</Text>
                  <SmallText muted>
                    为曾通过 GitHub 登录的成员更新团队成员身份。
                  </SmallText>
                </Stack>
                <Button
                  variant="outline"
                  size="sm"
                  icon="sync"
                  loading={syncAllTeams.isPending}
                  disabledReason={
                    canSync ? undefined : "You need permission to run a manual GitHub sync."
                  }
                  onClick={handleBulkSync}
                >
                  立即同步
                </Button>
              </Inline>
            )}
          </Stack>
        ) : (
          <SmallText muted>未配置</SmallText>
        )}
      </Card>
      <GithubOrgSyncConfigDialog data={data} open={configuring} onOpenChange={setConfiguring} />
      {upgradeGate}
    </>
  );
};
