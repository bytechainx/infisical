import { Detail, DetailLabel } from "@app/components/v3";
import { CircleCiScope } from "@app/hooks/api/integrationAuth/types";
import { IntegrationMappingBehavior, TIntegrationWithEnv } from "@app/hooks/api/integrations/types";

import { integrationSlugNameMapping } from "../IntegrationsDetailsByIDPage.utils";

type Props = {
  integration: TIntegrationWithEnv;
};

export const IntegrationConnectionSection = ({ integration }: Props) => {
  const specifcQoveryDetails = () => {
    if (integration.integration !== "qovery") return null;

    return (
      <div className="flex flex-row">
        <Detail>
          <DetailLabel>组织</DetailLabel>
          <div className="text-sm text-label">{integration?.owner || "-"}</div>
        </Detail>
        <Detail>
          <DetailLabel>项目</DetailLabel>
          <div className="text-sm text-label">{integration?.targetService || "-"}</div>
        </Detail>
        <Detail>
          <DetailLabel>目标环境</DetailLabel>
          <div className="text-sm text-label">{integration?.targetEnvironment || "-"}</div>
        </Detail>
      </div>
    );
  };

  const isNotAwsManagerOneToOneDetails = () => {
    const isAwsSecretManagerOneToOne =
      integration.integration === "aws-secret-manager" &&
      integration.metadata?.mappingBehavior === IntegrationMappingBehavior.ONE_TO_ONE;

    if (isAwsSecretManagerOneToOne) {
      return null;
    }

    const formLabel = () => {
      switch (integration.integration) {
        case "qovery":
          return integration.scope;
        case "circleci":
          if (integration.scope === CircleCiScope.Context) {
            return "Context";
          }

          return "Project";
        case "terraform-cloud":
          return "Project";
        case "aws-secret-manager":
          return "Secret";
        case "aws-parameter-store":
        case "rundeck":
          return "Path";
        case "bitbucket":
          return "Repository";
        case "octopus-deploy":
          return "Project";
        case "github":
          if (["github-env", "github-repo"].includes(integration.scope!)) {
            return "Repository";
          }
          return "Organization";

        default:
          return "App";
      }
    };

    const contents = () => {
      switch (integration.integration) {
        case "hashicorp-vault":
          return `${integration.app} - path: ${integration.path}`;
        case "github":
          if (integration.scope === "github-org") {
            return `${integration.owner}`;
          }
          return `${integration.owner}/${integration.app}`;
        case "aws-parameter-store":
        case "rundeck":
          return `${integration.path}`;

        default:
          return `${integration.app}`;
      }
    };

    return (
      <Detail>
        <DetailLabel>{formLabel()}</DetailLabel>
        <div className="text-sm text-label">{contents()}</div>
      </Detail>
    );
  };

  const targetEnvironmentDetails = () => {
    if (integration.integration === "bitbucket") {
      return (
        <Detail>
          <DetailLabel>工作区</DetailLabel>
          <div className="text-sm text-label">
            {integration.targetEnvironment || integration.targetEnvironmentId}
          </div>
        </Detail>
      );
    }

    if (integration.integration === "octopus-deploy") {
      return (
        <Detail>
          <DetailLabel>空间</DetailLabel>
          <div className="text-sm text-label">{integration.targetEnvironment}</div>
        </Detail>
      );
    }

    if (
      ["vercel", "netlify", "railway", "gitlab", "teamcity"].includes(integration.integration) ||
      (integration.integration === "github" && integration.scope === "github-env")
    ) {
      return (
        <Detail>
          <DetailLabel>目标环境</DetailLabel>
          <div className="text-sm text-label">
            {integration.targetEnvironment || integration.targetEnvironmentId}
          </div>
        </Detail>
      );
    }

    return null;
  };

  const generalIntegrationSpecificDetails = () => {
    if (integration.integration === "checkly" && integration.targetService) {
      return (
        <Detail>
          <DetailLabel>组</DetailLabel>
          <div className="text-sm text-label">{integration.targetService}</div>
        </Detail>
      );
    }

    if (integration.integration === "circleci" && integration.owner) {
      return (
        <Detail>
          <DetailLabel>组织</DetailLabel>
          <div className="text-sm text-label">{integration.owner}</div>
        </Detail>
      );
    }

    if (integration.integration === "terraform-cloud" && integration.targetService) {
      return (
        <Detail>
          <DetailLabel>分类</DetailLabel>
          <div className="text-sm text-label">{integration.targetService}</div>
        </Detail>
      );
    }

    if (integration.integration === "checkly" || integration.integration === "github") {
      return (
        <Detail>
          <DetailLabel>密钥后缀</DetailLabel>
          <div className="text-sm text-label">{integration?.metadata?.secretSuffix || "-"}</div>
        </Detail>
      );
    }

    if (integration.integration === "bitbucket" && integration.targetServiceId) {
      return (
        <Detail>
          <DetailLabel>部署环境</DetailLabel>
          <div className="text-sm text-label">{integration.targetService}</div>
        </Detail>
      );
    }

    if (integration.integration === "windmill" && integration.url) {
      return (
        <Detail>
          <DetailLabel>实例地址</DetailLabel>
          <div className="text-sm text-label">{integration.url}</div>
        </Detail>
      );
    }

    return null;
  };

  return (
    <div className="mt-4 rounded-lg border border-border-control bg-surface-base p-4">
      <div className="flex items-center justify-between border-b border-border-emphasis pb-4">
        <h3 className="text-lg font-normal text-foreground">连接</h3>
      </div>

      <div className="mt-4">
        <DetailLabel className="my-2">来源</DetailLabel>

        <div className="space-y-2 rounded-lg border border-border-subtle bg-surface-raised p-2">
          <Detail>
            <DetailLabel>环境</DetailLabel>
            <div className="text-sm text-label">{integration.environment.name}</div>
          </Detail>
          <Detail>
            <DetailLabel>密钥路径</DetailLabel>
            <div className="text-sm text-label">{integration.secretPath}</div>
          </Detail>
        </div>

        <DetailLabel className="my-2">目标</DetailLabel>
        <div className="space-y-2 rounded-lg border border-border-subtle bg-surface-raised p-2">
          <Detail>
            <DetailLabel>平台</DetailLabel>
            <div className="text-sm text-label">
              {integrationSlugNameMapping?.[integration.integration]}
            </div>
          </Detail>

          {specifcQoveryDetails()}
          {isNotAwsManagerOneToOneDetails()}
          {targetEnvironmentDetails()}
          {generalIntegrationSpecificDetails()}
        </div>
      </div>
    </div>
  );
};
