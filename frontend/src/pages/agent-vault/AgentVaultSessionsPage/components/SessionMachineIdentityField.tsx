import { useState } from "react";
import { Link } from "@tanstack/react-router";
import axios from "axios";
import { BotIcon, TriangleAlertIcon } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel
} from "@app/components/v3";
import {
  ProjectPermissionAgentVaultAccessBundleActions,
  ProjectPermissionIdentityActions,
  ProjectPermissionSub,
  useOrganization,
  useProject,
  useProjectPermission
} from "@app/context";
import { useDebounce } from "@app/hooks";
import {
  useAddAgentVaultAccessBundleMembers,
  useIsAgentVaultAccessBundleMember,
  useListAgentVaultMembers
} from "@app/hooks/api/agentVault";
import { AgentVaultMemberType } from "@app/hooks/api/agentVault/enums";
import { TAgentVaultAccessBundleListItem } from "@app/hooks/api/agentVault/types";
import { useGetIdentityUniversalAuth } from "@app/hooks/api/identities";
import { ProjectType } from "@app/hooks/api/projects/types";
import { ProjectMembershipRole } from "@app/hooks/api/roles/types";
import { CreateProjectIdentityForm } from "@app/pages/project/AccessControlPage/components/IdentityTab/components/CreateProjectIdentity/CreateProjectIdentityForm";

// The role travels with the pick, because the search results it came from change as the user types.
export type TSnippetIdentity = { id: string; name: string; role?: string };

type TSnippetClientId = {
  identity: TSnippetIdentity | null;
  clientId: string | null;
  hasNoUniversalAuth: boolean;
  hasLoadError: boolean;
};

// The endpoint answers 404 when the identity has no Universal Auth configuration, and 400 when it
// has one but Universal Auth isn't among its auth methods; both messages name Universal Auth. Any
// other failure, including a 404 or 400 for another reason, says nothing about the identity's auth,
// so it gets the usual retry and isn't reported as missing Universal Auth.
const isNoUniversalAuthError = (error: unknown) =>
  axios.isAxiosError<{ message?: string }>(error) &&
  (error.response?.status === 404 || error.response?.status === 400) &&
  /universal auth/i.test(error.response?.data?.message ?? "");

// Holds the last loaded result while the next identity's loads, so switching identities doesn't
// blank the snippet and the notices before filling them back in.
export const useSnippetClientId = (identity: TSnippetIdentity | null): TSnippetClientId => {
  const { data, error, isPending } = useGetIdentityUniversalAuth(identity?.id ?? "", {
    retry: (failureCount, retryError) => !isNoUniversalAuthError(retryError) && failureCount < 1,
    // The notices link to the identity's page in a new tab, so pick up auth added there on return.
    refetchOnWindowFocus: true
  });
  const isLoading = Boolean(identity) && isPending;
  const hasNoUniversalAuth = Boolean(identity) && isNoUniversalAuthError(error);
  const latest: TSnippetClientId = {
    identity,
    clientId: identity && data?.identityId === identity.id ? data.clientId : null,
    hasNoUniversalAuth,
    hasLoadError: Boolean(identity && error) && !hasNoUniversalAuth
  };

  const [settled, setSettled] = useState(latest);
  const isSettledStale =
    settled.identity?.id !== latest.identity?.id ||
    settled.clientId !== latest.clientId ||
    settled.hasNoUniversalAuth !== latest.hasNoUniversalAuth ||
    settled.hasLoadError !== latest.hasLoadError;
  if (!isLoading && isSettledStale) setSettled(latest);

  return isLoading ? settled : latest;
};

type Props = {
  identity: TSnippetIdentity | null;
  onIdentityChange: (identity: TSnippetIdentity | null) => void;
  accessBundle: TAgentVaultAccessBundleListItem | null;
  // From useSnippetClientId in the dialog, which also needs the client ID for its snippets.
  snippet: TSnippetClientId;
  // Sandbox platform files read the credentials from the environment instead of having them filled in.
  hasEnvCredentials?: boolean;
};

export const SessionMachineIdentityField = ({
  identity,
  onIdentityChange,
  accessBundle,
  snippet,
  hasEnvCredentials = false
}: Props) => {
  const { projectId } = useProject();
  const { currentOrg } = useOrganization();
  const { permission } = useProjectPermission();
  const canCreateIdentity = permission.can(
    ProjectPermissionIdentityActions.Create,
    ProjectPermissionSub.Identity
  );
  // The grant check reads the bundle's members, which takes ManageMembers, as does granting from the warning.
  const canManageBundleMembers = permission.can(
    ProjectPermissionAgentVaultAccessBundleActions.ManageMembers,
    ProjectPermissionSub.AgentVaultAccessBundles
  );

  const [search, setSearch] = useState("");
  const [isCreatingIdentity, setIsCreatingIdentity] = useState(false);
  const [debouncedSearch] = useDebounce(search);
  const { data: identities, isFetching } = useListAgentVaultMembers(projectId, {
    actorType: AgentVaultMemberType.MachineIdentity,
    search: debouncedSearch.trim() || undefined,
    limit: 50
  });
  const isAdminIdentity = identity?.role === ProjectMembershipRole.Admin;

  const { data: isGranted, isPlaceholderData: isGrantCheckStale } =
    useIsAgentVaultAccessBundleMember(
      projectId,
      accessBundle?.id ?? "",
      identity && canManageBundleMembers
        ? { type: AgentVaultMemberType.MachineIdentity, id: identity.id, name: identity.name }
        : null
    );
  const latestGrant = {
    identity,
    accessBundle,
    needsGrant:
      canManageBundleMembers &&
      Boolean(identity && accessBundle) &&
      isGranted !== undefined &&
      !isAdminIdentity &&
      !isGranted
  };
  // The check keeps the previous identity and bundle's answer until the new one loads, which would
  // flash the warning for a pair that has the grant. Until then the warning keeps naming the pair
  // it was answered for.
  const [settledGrant, setSettledGrant] = useState(latestGrant);
  if (
    !isGrantCheckStale &&
    (settledGrant.identity?.id !== latestGrant.identity?.id ||
      settledGrant.accessBundle?.id !== latestGrant.accessBundle?.id ||
      settledGrant.needsGrant !== latestGrant.needsGrant)
  )
    setSettledGrant(latestGrant);
  const grant = isGrantCheckStale ? settledGrant : latestGrant;
  const isGrantForCurrentPick =
    grant.identity?.id === identity?.id && grant.accessBundle?.id === accessBundle?.id;

  const grantAccess = useAddAgentVaultAccessBundleMembers(projectId);

  const onGrant = async () => {
    if (!identity || !accessBundle) return;
    try {
      await grantAccess.mutateAsync({
        accessBundleId: accessBundle.id,
        machineIdentityIds: [identity.id]
      });
      createNotification({
        text: `已向 ${identity.name} 授予 ${accessBundle.name}`,
        type: "success"
      });
    } catch {
      // A failed request returns a 4xx that the global request handler surfaces as a toast
    }
  };

  const renderIdentityPageLink = (target: TSnippetIdentity | null, text?: string) =>
    target && (
      <Link
        to="/organizations/$orgId/projects/agent-vault/$projectId/identities/$identityId"
        params={{ orgId: currentOrg.id, projectId, identityId: target.id }}
        // A new tab, so the dialog keeps its picks while the user looks something up.
        target="_blank"
        rel="noopener noreferrer"
        className="underline underline-offset-2 hover:text-foreground"
      >
        {text ?? `${target.name} 的页面`}
      </Link>
    );

  const hasNotice = snippet.hasNoUniversalAuth || grant.needsGrant;

  // A fragment, because both parts sit in the dialog's grid: the picker in its column and the
  // notices on a row of their own under both columns.
  return (
    <>
      <Field>
        <FieldLabel htmlFor="agent-vault-session-snippet-identity">机器身份</FieldLabel>
        <FieldContent>
          <Combobox
            id="agent-vault-session-snippet-identity"
            options={identities?.members ?? []}
            value={identity}
            shouldFilter={false}
            isLoading={isFetching}
            includeMissingSelectedOptions
            onInputValueChange={setSearch}
            getOptionValue={(option) => option.id}
            getOptionLabel={(option) => option.name}
            placeholder="选择一个机器身份"
            searchPlaceholder="搜索机器身份..."
            emptyMessage="没有匹配的机器身份。"
            modal
            renderOption={(option) => (
              <span className="flex min-w-0 items-center gap-2">
                <BotIcon className="size-4 shrink-0 text-muted" />
                <span className="truncate">{option.name}</span>
              </span>
            )}
            renderValue={(option) => (
              <span className="flex min-w-0 items-center gap-2">
                <BotIcon className="size-4 shrink-0 text-muted" />
                <span className="truncate">{option.name}</span>
              </span>
            )}
            onValueChange={(option) =>
              onIdentityChange(
                option ? { id: option.id, name: option.name, role: option.role } : null
              )
            }
            onClear={() => onIdentityChange(null)}
            creation={
              canCreateIdentity
                ? {
                    mode: "sheet",
                    title: "将机器身份添加到 Agent Vault",
                    description: "创建新的机器身份或分配现有机器身份",
                    emptyLabel: "Create New Machine Identity",
                    formatLabel: () => "Create New Machine Identity",
                    isPending: isCreatingIdentity,
                    renderForm: ({ cancel, complete }) => (
                      <CreateProjectIdentityForm
                        projectId={projectId}
                        projectType={ProjectType.AgentVault}
                        productLabel="Agent Vault"
                        canGrantPrivileges={false}
                        onClose={cancel}
                        onComplete={(created) => {
                          onIdentityChange(created);
                          complete();
                        }}
                        onPendingChange={setIsCreatingIdentity}
                      />
                    )
                  }
                : undefined
            }
          />
          {/* Holds two lines before and after the pick, so the snippets below don't jump when it fills in. */}
          <FieldDescription className="min-h-8">
            {snippet.hasNoUniversalAuth ? null : (
              <>
                {hasEnvCredentials && snippet.identity && (
                  <>
                    以下文件从环境变量中读取凭证。请将其设置为{" "}
                    {snippet.identity.name}的客户端 ID 及其一个{" "}
                    {renderIdentityPageLink(snippet.identity, "client secrets")}.
                  </>
                )}
                {!hasEnvCredentials && snippet.identity && snippet.hasLoadError && (
                  <>
                    无法加载 {snippet.identity.name}的客户端 ID，因此下方代码片段显示 <span className="font-mono">&lt;client-id&gt;</span>。您可以在以下位置找到它：{" "}
                    {renderIdentityPageLink(snippet.identity)}.
                  </>
                )}
                {!hasEnvCredentials && snippet.identity && !snippet.hasLoadError && (
                  <>
                    以下代码片段包含 {snippet.identity.name}的客户端 ID。请替换{" "}
                    <span className="font-mono">&lt;client-secret&gt;</span> 使用其任一{" "}
                    {renderIdentityPageLink(snippet.identity, "client secrets")}.
                  </>
                )}
                {!snippet.identity &&
                  (hasEnvCredentials
                    ? "您的代码以机器身份创建会话。请选择一个以查看下方文件所需的凭据。"
                    : "您的代码以机器身份创建会话。请选择一个以在下方填入其客户端 ID。")}
              </>
            )}
          </FieldDescription>
        </FieldContent>
      </Field>

      {hasNotice && (
        <div className="flex flex-col gap-3 md:col-span-2">
          {snippet.hasNoUniversalAuth && (
            <Alert variant="warning">
              <TriangleAlertIcon />
              <AlertDescription>
                <p>
                  {snippet.identity?.name} 未使用 Universal Auth，因此没有客户端 ID。请在以下位置添加 Universal Auth： {renderIdentityPageLink(snippet.identity)}.
                </p>
              </AlertDescription>
            </Alert>
          )}

          {grant.needsGrant && (
            <Alert variant="warning">
              <TriangleAlertIcon />
              <AlertTitle>
                {grant.identity?.name} 无法使用 {grant.accessBundle?.name}
              </AlertTitle>
              <AlertDescription>
                <p>在将访问包授予会话之前，创建会话将会失败。</p>
                <Button
                  variant="warning"
                  size="xs"
                  className="mt-2"
                  isPending={grantAccess.isPending}
                  // While the next pick's grants load, the warning still names the previous one.
                  isDisabled={!isGrantForCurrentPick}
                  onClick={onGrant}
                >
                  授予访问权限
                </Button>
              </AlertDescription>
            </Alert>
          )}
        </div>
      )}
    </>
  );
};
