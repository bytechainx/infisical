import { useQuery } from "@tanstack/react-query";
import { GitBranch } from "lucide-react";

import { GithubSyncUpgradeIntent, UpgradeGate } from "@app/components/license/UpgradeGate";
import { createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Detail,
  DetailLabel,
  DetailValue,
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldTitle,
  Skeleton,
  Toggle
} from "@app/components/v3";
import { OrgPermissionActions, OrgPermissionSubjects, useSubscription } from "@app/context";
import {
  githubOrgSyncConfigQueryKeys,
  useSyncAllGithubTeams,
  useUpdateGithubSyncOrgConfig
} from "@app/hooks/api";
import { usePopUp } from "@app/hooks/usePopUp";

import { GithubOrgSyncConfigModal } from "./GithubOrgSyncConfigModal";

export const OrgGithubSyncSection = () => {
  const { subscription } = useSubscription();
  const { popUp, handlePopUpOpen, handlePopUpToggle } = usePopUp([
    "upgradePlan",
    "githubOrgSyncConfig",
    "deleteGithubOrgSyncConfig"
  ] as const);

  const githubOrgSyncConfig = useQuery({
    ...githubOrgSyncConfigQueryKeys.get(),
    enabled: subscription.githubOrgSync,
    retry: false
  });

  const updateGithubSyncOrgConfig = useUpdateGithubSyncOrgConfig();
  const syncAllTeamsMutation = useSyncAllGithubTeams();

  const isPending = subscription.githubOrgSync && githubOrgSyncConfig.isPending;
  const data = !isPending && !githubOrgSyncConfig?.isError ? githubOrgSyncConfig?.data : undefined;

  const handleBulkSync = async () => {
    const result = await syncAllTeamsMutation.mutateAsync();
    const details = [];
    if (result.createdTeams.length > 0) {
      details.push(
        `${result.createdTeams.length} new team${result.createdTeams.length === 1 ? "" : "s"} created`
      );
    }
    if (result.updatedTeams.length > 0) {
      details.push(
        `${result.updatedTeams.length} team${result.updatedTeams.length === 1 ? "" : "s"} updated`
      );
    }
    if (result.removedMemberships > 0) {
      details.push(
        `${result.removedMemberships} membership${result.removedMemberships === 1 ? "" : "s"} removed`
      );
    }

    if (result.errors && result.errors.length > 0) {
      createNotification({
        text: `GitHub 团队同步已完成，但存在警告。${details.length > 0 ? ` ${details.join(", ")}.` : ""} ${result.errors.join(" ")}`,
        type: "warning"
      });
      return;
    }

    createNotification({
      text: `GitHub 团队已同步。${details.length > 0 ? ` ${details.join(", ")}.` : ""}`,
      type: "success"
    });
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>
            <GitBranch className="size-4 text-accent" />
            GitHub 组织同步
          </CardTitle>
          <CardDescription>从您的 GitHub 组织团队同步用户组。</CardDescription>
          <CardAction>
            <OrgPermissionCan I={OrgPermissionActions.Read} a={OrgPermissionSubjects.GithubOrgSync}>
              {(isAllowed) => (
                <Button
                  variant="outline"
                  isDisabled={!isAllowed}
                  isPending={isPending}
                  onClick={() =>
                    subscription.githubOrgSync
                      ? handlePopUpOpen("githubOrgSyncConfig")
                      : handlePopUpOpen("upgradePlan", {
                          isEnterpriseFeature: true
                        })
                  }
                >
                  配置
                </Button>
              )}
            </OrgPermissionCan>
          </CardAction>
        </CardHeader>
        {(isPending || data) && (
          <CardContent>
            <FieldGroup>
              <Detail>
                <DetailLabel>GitHub 组织</DetailLabel>
                <DetailValue>
                  {isPending ? <Skeleton className="h-5 w-40" /> : data?.githubOrgName}
                </DetailValue>
              </Detail>
              {data && (
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldTitle>启用 GitHub 同步</FieldTitle>
                    <FieldDescription>
                      允许通过 GitHub 进行用户组置备/取消置备。
                    </FieldDescription>
                  </FieldContent>
                  <OrgPermissionCan
                    I={OrgPermissionActions.Edit}
                    a={OrgPermissionSubjects.GithubOrgSync}
                  >
                    {(isAllowed) => (
                      <Toggle
                        id="enable-sync"
                        variant="org"
                        checked={data.isActive}
                        onCheckedChange={(value) =>
                          updateGithubSyncOrgConfig.mutate({
                            isActive: value
                          })
                        }
                        disabled={!isAllowed || updateGithubSyncOrgConfig.isPending}
                      />
                    )}
                  </OrgPermissionCan>
                </Field>
              )}
              {data && data.isActive && (
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldTitle>立即同步</FieldTitle>
                    <FieldDescription>
                      为所有组织成员手动同步 GitHub 团队。这将为之前通过 GitHub 登录的用户更新团队成员身份。
                    </FieldDescription>
                  </FieldContent>
                  <OrgPermissionCan
                    I={OrgPermissionActions.Edit}
                    a={OrgPermissionSubjects.GithubOrgSyncManual}
                  >
                    {(isAllowed) => (
                      <Button
                        variant="outline"
                        isDisabled={!isAllowed || syncAllTeamsMutation.isPending}
                        isPending={syncAllTeamsMutation.isPending}
                        onClick={() => handleBulkSync()}
                      >
                        立即同步
                      </Button>
                    )}
                  </OrgPermissionCan>
                </Field>
              )}
            </FieldGroup>
          </CardContent>
        )}
      </Card>
      <GithubOrgSyncConfigModal
        data={data}
        popUp={popUp}
        handlePopUpOpen={handlePopUpOpen}
        handlePopUpToggle={handlePopUpToggle}
      />
      <UpgradeGate
        paywallKey="organization.org-github-sync"
        isOpen={popUp.upgradePlan.isOpen}
        onOpenChange={(isOpen) => handlePopUpToggle("upgradePlan", isOpen)}
        intent={{
          ...GithubSyncUpgradeIntent,
          isEnterpriseFeature: Boolean(popUp.upgradePlan.data?.isEnterpriseFeature)
        }}
      />
    </>
  );
};
