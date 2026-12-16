import { useEffect, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge,
  Field,
  FieldError,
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
import { IntegrationSyncBehavior } from "@app/hooks/api/integrations/types";
import { IntegrationsListPageTabs } from "@app/types/integrations";

const initialSyncBehaviors = [
  {
    label: "不导入 - 覆盖 Terraform Cloud 中的所有值",
    value: IntegrationSyncBehavior.OVERWRITE_TARGET
  },
  {
    label: "导入非敏感项 - 优先使用 Terraform Cloud 中的值",
    value: IntegrationSyncBehavior.PREFER_TARGET
  },
  {
    label: "导入非敏感项 - 优先使用 Infisical 中的值",
    value: IntegrationSyncBehavior.PREFER_SOURCE
  }
];

const variableTypes = [{ name: "env" }, { name: "terraform" }];

export const TerraformCloudConfigurePage = () => {
  const navigate = useNavigate();
  const { mutateAsync, isPending: isLoading } = useCreateIntegration();

  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();

  const integrationAuthId = useSearch({
    from: ROUTE_PATHS.SecretManager.Integratons.TerraformCloudConfigurePage.id,
    select: (el) => el.integrationAuthId
  });
  const { data: integrationAuth } = useGetIntegrationAuthById((integrationAuthId as string) ?? "");
  const { data: integrationAuthApps } = useGetIntegrationAuthApps({
    integrationAuthId: (integrationAuthId as string) ?? ""
  });

  const [selectedSourceEnvironment, setSelectedSourceEnvironment] = useState(
    currentProject.environments[0].slug
  );
  const [targetApp, setTargetApp] = useState("");
  const [secretPath, setSecretPath] = useState("/");
  const [variableType, setVariableType] = useState(variableTypes[0].name);
  const [variableTypeErrorText, setVariableTypeErrorText] = useState("");

  const [initialSyncBehavior, setInitialSyncBehavior] = useState("prefer-source");

  useEffect(() => {
    if (integrationAuthApps) {
      if (integrationAuthApps.length > 0) {
        setTargetApp(integrationAuthApps[0].name);
      } else {
        setTargetApp("none");
      }
    }
  }, [integrationAuthApps]);

  const handleButtonClick = async () => {
    try {
      if (!integrationAuth?.id) return;

      setVariableTypeErrorText("");
      if (variableType.length === 0) {
        setVariableTypeErrorText("Variable Type cannot be blank!");
        return;
      }

      await mutateAsync({
        integrationAuthId: integrationAuth?.id,
        isActive: true,
        app: targetApp,
        appId: integrationAuthApps?.find(
          (integrationAuthApp) => integrationAuthApp.name === targetApp
        )?.appId,
        sourceEnvironment: selectedSourceEnvironment,
        targetService: variableType,
        secretPath,
        metadata: {
          initialSyncBehavior
        }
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
    } catch (err) {
      console.error(err);
    }
  };

  return integrationAuth && selectedSourceEnvironment && integrationAuthApps && targetApp ? (
    <div className="flex h-full w-full items-center justify-center">
      <PageTitle title="创建 Terraform Cloud 集成" />
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle>
            <img
              src="/images/integrations/Terraform.png"
              height={35}
              width={35}
              alt="Terraform 徽标"
            />
            Terraform Cloud 集成
            <DocumentationLinkBadge href="https://infisical.com/docs/integrations/cloud/terraform-cloud" />
          </CardTitle>
          <CardDescription>
            指定要推送到哪个 Terraform 项目的 Infisical 环境和路径。
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="TerraformCloudConfigurePage-field-1">
              项目环境
            </FieldLabel>
            <Select
              value={selectedSourceEnvironment}
              onValueChange={(val) => setSelectedSourceEnvironment(val)}
            >
              <SelectTrigger
                id="TerraformCloudConfigurePage-field-1"
                aria-describedby="TerraformCloudConfigurePage-field-1-feedback"
                className="w-full"
              >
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
          <Field>
            <FieldLabel htmlFor="TerraformCloudConfigurePage-field-2">密钥路径</FieldLabel>
            <Input
              id="TerraformCloudConfigurePage-field-2"
              aria-describedby="TerraformCloudConfigurePage-field-2-feedback"
              value={secretPath}
              onChange={(evt) => setSecretPath(evt.target.value)}
              placeholder="请提供路径，默认为 /"
            />
          </Field>
          <Field data-invalid={variableTypeErrorText !== ""}>
            <FieldLabel htmlFor="TerraformCloudConfigurePage-field-3">分类</FieldLabel>
            <Select value={variableType} onValueChange={(val) => setVariableType(val)}>
              <SelectTrigger
                id="TerraformCloudConfigurePage-field-3"
                aria-describedby="TerraformCloudConfigurePage-field-3-feedback"
                isError={variableTypeErrorText !== ""}
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {variableTypes.map((variable) => (
                  <SelectItem value={variable.name} key={`target-app-${variable.name}`}>
                    {variable.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {variableTypeErrorText !== "" && (
              <FieldError id="TerraformCloudConfigurePage-field-3-feedback">
                {variableTypeErrorText}
              </FieldError>
            )}
          </Field>
          <Field>
            <FieldLabel htmlFor="TerraformCloudConfigurePage-field-4">
              Terraform Cloud 项目
            </FieldLabel>
            <Select
              value={targetApp}
              onValueChange={(val) => setTargetApp(val)}
              disabled={integrationAuthApps.length === 0}
            >
              <SelectTrigger
                id="TerraformCloudConfigurePage-field-4"
                aria-describedby="TerraformCloudConfigurePage-field-4-feedback"
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {integrationAuthApps.length > 0 ? (
                  integrationAuthApps.map((integrationAuthApp) => (
                    <SelectItem
                      value={integrationAuthApp.name}
                      key={`target-app-${integrationAuthApp.name}`}
                    >
                      {integrationAuthApp.name}
                    </SelectItem>
                  ))
                ) : (
                  <SelectItem value="none" key="target-app-none">
                    未找到项目
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="TerraformCloudConfigurePage-field-5">
              初始同步行为
            </FieldLabel>
            <Select value={initialSyncBehavior} onValueChange={(e) => setInitialSyncBehavior(e)}>
              <SelectTrigger
                id="TerraformCloudConfigurePage-field-5"
                aria-describedby="TerraformCloudConfigurePage-field-5-feedback"
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {initialSyncBehaviors.map((b) => {
                  return (
                    <SelectItem value={b.value} key={`sync-behavior-${b.value}`}>
                      {b.label}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </Field>
        </CardContent>
        <CardFooter className="justify-end border-t pt-4">
          <Button
            onClick={handleButtonClick}
            isPending={isLoading}
            isDisabled={integrationAuthApps.length === 0}
            variant="project"
          >
            创建集成
          </Button>
        </CardFooter>
      </Card>
    </div>
  ) : (
    <>
      <PageTitle title="创建 Terraform Cloud 集成" />
      <div />
    </>
  );
};
