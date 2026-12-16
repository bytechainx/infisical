import { useState } from "react";
import {
  faArrowUpRightFromSquare,
  faBookOpen,
  faBugs,
  faCircleInfo
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useNavigate, useSearch } from "@tanstack/react-router";

import { createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import {
  Badge,
  Button,
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Field,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@app/components/v3";
import { ROUTE_PATHS } from "@app/const/routes";
import { useOrganization, useProject } from "@app/context";
import { useCreateIntegration } from "@app/hooks/api";
import {
  useGetIntegrationAuthApps,
  useGetIntegrationAuthById
} from "@app/hooks/api/integrationAuth";
import { IntegrationsListPageTabs } from "@app/types/integrations";

export const DatabricksConfigurePage = () => {
  const navigate = useNavigate();
  const { mutateAsync, isPending } = useCreateIntegration();

  const { currentProject } = useProject();
  const { currentOrg } = useOrganization();
  const integrationAuthId = useSearch({
    from: ROUTE_PATHS.SecretManager.Integratons.DatabricksConfigurePage.id,
    select: (el) => el.integrationAuthId
  });

  const { data: integrationAuth, isPending: isintegrationAuthLoading } = useGetIntegrationAuthById(
    (integrationAuthId as string) ?? ""
  );

  const { data: integrationAuthScopes, isPending: isIntegrationAuthScopesLoading } =
    useGetIntegrationAuthApps({
      integrationAuthId: (integrationAuthId as string) ?? ""
    });

  const [selectedSourceEnvironment, setSelectedSourceEnvironment] = useState(
    currentProject.environments[0].slug
  );
  const [targetScope, setTargetScope] = useState("");
  const [secretPath, setSecretPath] = useState("/");

  const handleButtonClick = async () => {
    if (!integrationAuth?.id) return;

    if (!targetScope) {
      createNotification({
        type: "error",
        text: "请选择一个作用域"
      });
      return;
    }

    const selectedScope = integrationAuthScopes?.find(
      (integrationAuthScope) => integrationAuthScope.name === targetScope
    );

    if (!selectedScope) {
      createNotification({
        type: "error",
        text: "所选作用域无效"
      });
      return;
    }

    await mutateAsync({
      integrationAuthId: integrationAuth?.id,
      isActive: true,
      app: selectedScope.name, // scope name
      sourceEnvironment: selectedSourceEnvironment,
      secretPath
    });

    navigate({
      to: "/organizations/$orgId/projects/secret-management/$projectId/integrations",
      params: {
        orgId: currentOrg.id,
        projectId: currentProject.id
      },
      search: {
        selectedTab: IntegrationsListPageTabs.NativeIntegrations
      }
    });
  };

  return integrationAuth && selectedSourceEnvironment && integrationAuthScopes ? (
    <div className="flex h-full w-full flex-col items-center justify-center">
      <PageTitle title="配置 Databricks 集成" />
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle>
            <img
              src="/images/integrations/Databricks.png"
              height={30}
              width={30}
              alt="Databricks 徽标"
            />
            <span>Databricks 集成</span>
          </CardTitle>
          <CardDescription>
            选择要将 Infisical 中的哪个环境或文件夹同步到哪个 Databricks 密钥作用域。
          </CardDescription>
          <CardAction>
            <Badge variant="info" asChild>
              <a
                href="https://infisical.com/docs/integrations/cloud/databricks"
                target="_blank"
                rel="noopener noreferrer"
              >
                <FontAwesomeIcon icon={faBookOpen} />
                文档
                <FontAwesomeIcon icon={faArrowUpRightFromSquare} />
              </a>
            </Badge>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <Field data-invalid={false}>
            <FieldLabel htmlFor="databricks-project-environment">项目环境</FieldLabel>
            <Select
              value={selectedSourceEnvironment}
              onValueChange={(val) => setSelectedSourceEnvironment(val)}
            >
              <SelectTrigger className="w-full" id="databricks-project-environment">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {currentProject?.environments.map((sourceEnvironment) => (
                  <SelectItem
                    value={sourceEnvironment.slug}
                    key={`source-environment-${sourceEnvironment.slug}`}
                  >
                    {sourceEnvironment.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field data-invalid={false}>
            <FieldLabel htmlFor="databricks-secrets-path">密钥路径</FieldLabel>
            <Input
              value={secretPath}
              onChange={(evt) => setSecretPath(evt.target.value)}
              placeholder="请提供路径，默认为 /"
              id="databricks-secrets-path"
            />
          </Field>
          {integrationAuthScopes && (
            <Field data-invalid={false}>
              <FieldLabel htmlFor="databricks-databricks-scope">Databricks Scope</FieldLabel>
              <Select
                value={targetScope}
                onValueChange={(val) => {
                  setTargetScope(val);
                }}
                disabled={integrationAuthScopes.length === 0}
              >
                <SelectTrigger className="w-full" id="databricks-databricks-scope">
                  <SelectValue
                    placeholder={
                      integrationAuthScopes.length === 0 ? "未找到作用域。" : "选择作用域..."
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {integrationAuthScopes.length > 0 ? (
                    integrationAuthScopes.map((scope) => (
                      <SelectItem value={scope.name!} key={`target-scope-${scope.name}`}>
                        {scope.name}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="none" key="target-app-none">
                      未找到作用域
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </Field>
          )}
        </CardContent>
        <CardFooter className="justify-end">
          <Button
            onClick={handleButtonClick}
            isPending={isPending}
            isDisabled={integrationAuthScopes.length === 0 || isPending}
            variant="project"
          >
            创建集成
          </Button>
        </CardFooter>
      </Card>
      <div className="mt-6 w-full max-w-md border-t border-border-faint" />
      <div className="mt-6 flex w-full max-w-lg flex-col rounded-md border border-border-control bg-surface-raised p-4">
        <div className="flex flex-row items-center">
          <FontAwesomeIcon icon={faCircleInfo} className="text-xl text-foreground-secondary" />{" "}
          <span className="text-md ml-3 text-foreground">实用提示</span>
        </div>
        <span className="mt-4 text-sm text-label">
          与 Databricks 集成时，Infisical 将作为所配置 Databricks 作用域内密钥的唯一可信数据源。
        </span>
        <span className="mt-4 text-sm text-label">
          任何未在 Infisical 中存在的密钥都将从指定作用域中移除。为防止非 Infisical 管理的密钥被移除，Infisical 建议为您的集成创建专用的密钥作用域。
        </span>
      </div>
    </div>
  ) : (
    <div className="flex h-full w-full items-center justify-center">
      <PageTitle title="配置 Databricks 集成" />
      {isIntegrationAuthScopesLoading || isintegrationAuthLoading ? (
        <img
          src="/images/loading/loading.gif"
          height={70}
          width={120}
          alt="infisical loading indicator"
        />
      ) : (
        <div className="flex h-max max-w-md flex-col rounded-md border border-border-control bg-surface-raised p-6 text-center text-foreground-secondary">
          <FontAwesomeIcon icon={faBugs} className="inlineli my-2 text-6xl" />
          <p>
            出现问题，请联系{" "}
            <a
              className="inline cursor-pointer text-foreground underline decoration-project underline-offset-4 opacity-80 duration-200 hover:opacity-100"
              target="_blank"
              rel="noopener noreferrer"
              href="mailto:support@infisical.com"
            >
              support@infisical.com
            </a>{" "}
            如果问题仍然存在。
          </p>
        </div>
      )}
    </div>
  );
};
