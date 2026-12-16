import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Info, TriangleAlert } from "lucide-react";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
  Button,
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  Toggle,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  OrgPermissionActions,
  OrgPermissionSubjects,
  useOrganization,
  useOrgPermission
} from "@app/context";
import { SlackDirectMessageReadiness, TPamSlackApproverMatches } from "@app/hooks/api/pam/types";
import {
  fetchSlackReinstallUrl,
  useGetWorkflowIntegrations
} from "@app/hooks/api/workflowIntegrations/queries";
import {
  WorkflowIntegrationPlatform,
  WorkflowIntegrationStatus
} from "@app/hooks/api/workflowIntegrations/types";

export type TSlackApproverDraft = {
  enabled: boolean;
  workflowIntegrationId: string | null;
  allowDecisions: boolean;
};

type IntegrationOption = { value: string; label: string };

const MAX_NAMED_UNMATCHED = 2;

const renderWorkspace = (option: IntegrationOption) => (
  <span className="flex min-w-0 items-center gap-2">
    <img src="/images/integrations/Slack.svg" alt="" className="size-4 shrink-0" />
    <span className="truncate">{option.label}</span>
  </span>
);

type Props = {
  draft: TSlackApproverDraft;
  onChange: (draft: TSlackApproverDraft) => void;
  matches?: TPamSlackApproverMatches;
  // Approvers, or groups with members, that have no Slack account for their email.
  unmatchedApprovers: string[];
  // Slack lookups are capped per check, so large groups are only partly checked.
  isCheckPartial: boolean;
  isEmailOn: boolean;
  hasUnsavedChanges: boolean;
  savedIntegration?: IntegrationOption;
};

export const SlackApproverSettings = ({
  draft,
  onChange,
  matches,
  unmatchedApprovers,
  isCheckPartial,
  isEmailOn,
  hasUnsavedChanges,
  savedIntegration
}: Props) => {
  const { currentOrg } = useOrganization();
  const { permission } = useOrgPermission();
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [isShowingAllUnmatched, setIsShowingAllUnmatched] = useState(false);
  const canReconnect = permission.can(OrgPermissionActions.Create, OrgPermissionSubjects.Settings);

  const { data: integrations = [] } = useGetWorkflowIntegrations(currentOrg.id);
  const options: IntegrationOption[] = integrations
    .filter(
      (integration) =>
        integration.integration === WorkflowIntegrationPlatform.SLACK &&
        integration.status === WorkflowIntegrationStatus.Installed
    )
    .map((integration) => ({ value: integration.id, label: integration.slug }));
  // A folder admin who can't read org settings can't list integrations, so the saved one comes from the folder.
  if (savedIntegration && !options.some((opt) => opt.value === savedIntegration.value)) {
    options.push(savedIntegration);
  }
  const selected = options.find((opt) => opt.value === draft.workflowIntegrationId) ?? null;

  const unmatchedLabel =
    unmatchedApprovers.length > MAX_NAMED_UNMATCHED
      ? `${unmatchedApprovers.slice(0, MAX_NAMED_UNMATCHED).join(", ")} and ${unmatchedApprovers.length - MAX_NAMED_UNMATCHED} others`
      : unmatchedApprovers.join(" and ");

  const reconnect = async () => {
    if (!selected) return;
    setIsReconnecting(true);
    try {
      window.location.href = await fetchSlackReinstallUrl({
        id: selected.value,
        returnTo: `${window.location.pathname}${window.location.search}`
      });
    } catch {
      setIsReconnecting(false);
      createNotification({ type: "error", text: `无法开始重新连接 ${selected.label}` });
    }
  };

  const integrationsLink = (
    <Link
      to="/organizations/$orgId/integrations"
      params={{ orgId: currentOrg.id }}
      search={{ selectedTab: "workflow-integrations" }}
      className="underline underline-offset-2"
    >
      工作流集成
    </Link>
  );

  return (
    <>
      <Field orientation="horizontal">
        <FieldContent>
          <FieldLabel htmlFor="slack-approvers-on-request">Slack 审批人</FieldLabel>
          <FieldDescription id="slack-approvers-on-request-description">
            除了应用内通知外，审批人还会针对每个新的访问请求收到一条 Slack 私信。
          </FieldDescription>
        </FieldContent>
        <Toggle
          id="slack-approvers-on-request"
          variant="pam"
          aria-describedby="slack-approvers-on-request-description"
          checked={draft.enabled}
          onCheckedChange={(enabled) =>
            onChange({ ...draft, enabled, allowDecisions: enabled && draft.allowDecisions })
          }
        />
      </Field>

      {draft.enabled && (
        <>
          <Field>
            <FieldLabel htmlFor="slack-approvers-integration">Slack 集成</FieldLabel>
            <Combobox
              id="slack-approvers-integration"
              isClearable={false}
              value={selected}
              options={options}
              onValueChange={(next) => onChange({ ...draft, workflowIntegrationId: next.value })}
              getOptionValue={(opt) => opt.value}
              getOptionLabel={(opt) => opt.label}
              renderOption={renderWorkspace}
              renderValue={renderWorkspace}
              placeholder="选择 Slack 集成..."
              emptyMessage="暂无 Slack 集成。请在“集成 > 工作流集成”下连接一个。"
            />
            <FieldDescription>
              审批人通过其 Infisical 邮箱与 Slack 用户进行匹配。
            </FieldDescription>
          </Field>

          {selected && matches?.readiness === SlackDirectMessageReadiness.NeedsReconnect && (
            <Alert variant="warning">
              <TriangleAlert />
              <AlertTitle>重新连接 {selected.label} 以发送私信</AlertTitle>
              <AlertDescription>
                {canReconnect ? (
                  <>
                    <span>Slack 需要新权限。现有告警将继续正常运行。</span>
                    <AlertAction>
                      <Tooltip open={hasUnsavedChanges ? undefined : false}>
                        <TooltipTrigger asChild>
                          <span>
                            <Button
                              variant="warning"
                              size="sm"
                              isPending={isReconnecting}
                              isDisabled={hasUnsavedChanges}
                              onClick={reconnect}
                            >
                              重新连接
                            </Button>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent>重新连接前请保存您的更改。</TooltipContent>
                      </Tooltip>
                    </AlertAction>
                  </>
                ) : (
                  <span>
                    Slack 需要新权限。请让组织管理员在以下位置重新连接：{" "}
                    {integrationsLink}.
                  </span>
                )}
              </AlertDescription>
            </Alert>
          )}

          {selected && matches?.readiness === SlackDirectMessageReadiness.InstanceNotConfigured && (
            <Alert variant="warning">
              <TriangleAlert />
              <AlertTitle>此实例尚未设置 Slack 私信</AlertTitle>
              <AlertDescription>
                实例管理员必须在“服务器控制台 &amp;gt; 集成 &amp;gt; Slack”下完成 Slack 应用设置。
              </AlertDescription>
            </Alert>
          )}

          {selected &&
            matches?.readiness === SlackDirectMessageReadiness.Ready &&
            (unmatchedApprovers.length > 0 || isCheckPartial) && (
              <Alert variant="info">
                <Info />
                <AlertTitle>
                  {unmatchedApprovers.length > 0
                    ? `在 Slack 中 ${unmatchedLabel} ${unmatchedApprovers.length === 1 ? "isn't" : "aren't"}`
                    : "部分审批人未在 Slack 中完成核验"}
                </AlertTitle>
                <AlertDescription>
                  {unmatchedApprovers.length > 0 &&
                    `没有 Slack 账户绑定其 Infisical 邮箱，因此他们仅会收到 ${isEmailOn ? "email and in-app notifications" : "in-app notifications"}。`}
                  {isCheckPartial &&
                    "大型用户组仅进行了部分检查。没有 Slack 账户的成员仍会收到其他通知。"}
                  {unmatchedApprovers.length > MAX_NAMED_UNMATCHED && (
                    <>
                      {isShowingAllUnmatched && (
                        <ul className="max-h-48 list-disc overflow-y-auto pl-4">
                          {unmatchedApprovers.map((approver) => (
                            <li key={approver}>{approver}</li>
                          ))}
                        </ul>
                      )}
                      <Button
                        variant="link"
                        size="xs"
                        onClick={() => setIsShowingAllUnmatched((isShowing) => !isShowing)}
                      >
                        {isShowingAllUnmatched
                          ? "收起"
                          : `显示全部 ${unmatchedApprovers.length}`}
                      </Button>
                    </>
                  )}
                </AlertDescription>
              </Alert>
            )}

          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel htmlFor="slack-approvers-decide">通过 Slack 批准</FieldLabel>
              <FieldDescription id="slack-approvers-decide-description">
                审批人可以使用私信中的按钮进行批准或拒绝。关闭此选项则每次审批均需登录 Infisical。
              </FieldDescription>
            </FieldContent>
            <Toggle
              id="slack-approvers-decide"
              variant="pam"
              aria-describedby="slack-approvers-decide-description"
              checked={draft.allowDecisions}
              onCheckedChange={(allowDecisions) => onChange({ ...draft, allowDecisions })}
            />
          </Field>
        </>
      )}
    </>
  );
};
