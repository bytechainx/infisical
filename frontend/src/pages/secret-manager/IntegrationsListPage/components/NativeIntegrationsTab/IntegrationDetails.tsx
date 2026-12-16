import { Detail, DetailLabel } from "@app/components/v3";
import { CircleCiScope } from "@app/hooks/api/integrationAuth/types";
import { IntegrationMappingBehavior, TIntegration } from "@app/hooks/api/integrations/types";

type Props = {
  integration: TIntegration;
};

const FIELD_CLASSNAME =
  "truncate rounded-md border border-border-subtle bg-surface-base px-3 py-2 font-sans text-sm text-foreground-soft";

export const getIntegrationDestination = (integration: TIntegration) =>
  (integration.integration === "hashicorp-vault" &&
    `${integration.app} - path: ${integration.path}`) ||
  (integration.scope === "github-org" && `${integration.owner}`) ||
  (["aws-parameter-store", "rundeck"].includes(integration.integration) && `${integration.path}`) ||
  (integration.scope?.startsWith("github-") && `${integration.owner}/${integration.app}`) ||
  integration.app ||
  "-";

export const IntegrationDetails = ({ integration }: Props) => {
  return (
    <div className="flex flex-col gap-2 p-2">
      {integration.integration === "octopus-deploy" && (
        <Detail>
          <DetailLabel>空间</DetailLabel>
          <div className={FIELD_CLASSNAME}>
            {integration.targetEnvironment || integration.targetEnvironmentId}
          </div>
        </Detail>
      )}
      {integration.integration === "qovery" && (
        <>
          <Detail>
            <DetailLabel>组织</DetailLabel>
            <div className={FIELD_CLASSNAME}>{integration?.owner || "-"}</div>
          </Detail>
          <Detail>
            <DetailLabel>项目</DetailLabel>
            <div className={FIELD_CLASSNAME}>{integration?.targetService || "-"}</div>
          </Detail>
          <Detail>
            <DetailLabel>环境</DetailLabel>
            <div className={FIELD_CLASSNAME}>{integration?.targetEnvironment || "-"}</div>
          </Detail>
        </>
      )}
      {!(
        integration.integration === "aws-secret-manager" &&
        integration.metadata?.mappingBehavior === IntegrationMappingBehavior.ONE_TO_ONE
      ) && (
        <Detail>
          <DetailLabel>
            {(integration.integration === "qovery" && integration?.scope) ||
              (integration.integration === "circleci" &&
                (integration.scope === CircleCiScope.Context ? "上下文" : "项目")) ||
              (integration.integration === "bitbucket" && "仓库") ||
              (integration.integration === "octopus-deploy" && "项目") ||
              (integration.integration === "aws-secret-manager" && "密钥") ||
              (["aws-parameter-store", "rundeck"].includes(integration.integration) && "路径") ||
              (integration?.integration === "terraform-cloud" && "项目") ||
              (integration?.scope === "github-org" && "组织") ||
              (["github-repo", "github-env"].includes(integration?.scope as string) &&
                "仓库") ||
              "应用"}
          </DetailLabel>
          <div className={FIELD_CLASSNAME}>{getIntegrationDestination(integration)}</div>
        </Detail>
      )}
      {(integration.integration === "vercel" ||
        integration.integration === "netlify" ||
        integration.integration === "railway" ||
        integration.integration === "gitlab" ||
        integration.integration === "teamcity" ||
        (integration.integration === "github" && integration.scope === "github-env")) && (
        <Detail>
          <DetailLabel>目标环境</DetailLabel>
          <div className={FIELD_CLASSNAME}>
            {integration.targetEnvironment || integration.targetEnvironmentId}
          </div>
        </Detail>
      )}
      {integration.integration === "bitbucket" && (
        <>
          {integration.targetServiceId && (
            <Detail>
              <DetailLabel>环境</DetailLabel>
              <div className={FIELD_CLASSNAME}>
                {integration.targetService || integration.targetServiceId}
              </div>
            </Detail>
          )}
          <Detail>
            <DetailLabel>工作区</DetailLabel>
            <div className={FIELD_CLASSNAME}>
              {integration.targetEnvironment || integration.targetEnvironmentId}
            </div>
          </Detail>
        </>
      )}
      {integration.integration === "checkly" && integration.targetService && (
        <Detail>
          <DetailLabel>组</DetailLabel>
          <div className={FIELD_CLASSNAME}>{integration.targetService}</div>
        </Detail>
      )}
      {integration.integration === "circleci" && integration.owner && (
        <Detail>
          <DetailLabel>组织</DetailLabel>
          <div className={FIELD_CLASSNAME}>{integration.owner}</div>
        </Detail>
      )}
      {integration.integration === "terraform-cloud" && integration.targetService && (
        <Detail>
          <DetailLabel>分类</DetailLabel>
          <div className={FIELD_CLASSNAME}>{integration.targetService}</div>
        </Detail>
      )}
      {(integration.integration === "checkly" || integration.integration === "github") &&
        integration?.metadata?.secretSuffix && (
          <Detail>
            <DetailLabel>密钥后缀</DetailLabel>
            <div className={FIELD_CLASSNAME}>{integration.metadata.secretSuffix}</div>
          </Detail>
        )}
      {integration.integration === "github" && integration.metadata?.githubVisibility ? (
        <div className="mt-2 text-xs text-foreground-secondary">
          {/* eslint-disable-next-line no-nested-ternary */}
          {integration.metadata?.githubVisibility === "selected"
            ? "* 同步到组织中的选定仓库。"
            : integration.metadata?.githubVisibility === "private"
              ? "* 同步到组织中的所有私有仓库"
              : "* 同步到组织中的所有公开和私有仓库"}
        </div>
      ) : undefined}
    </div>
  );
};
