import { useEffect, useMemo, useState } from "react";
import { faBugs, faCircleInfo } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { InfoIcon } from "lucide-react";

import { PageTitle } from "@app/components/PageTitle";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  DocumentationLinkBadge,
  Field,
  FieldDescription,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { ROUTE_PATHS } from "@app/const/routes";
import { useOrganization, useProject } from "@app/context";
import { useCreateIntegration } from "@app/hooks/api";
import {
  useGetIntegrationAuthApps,
  useGetIntegrationAuthById,
  useGetIntegrationAuthVercelBranches,
  useGetIntegrationAuthVercelCustomEnvironments
} from "@app/hooks/api/integrationAuth";
import { IntegrationSyncBehavior } from "@app/hooks/api/integrations/types";
import { IntegrationsListPageTabs } from "@app/types/integrations";

const vercelEnvironments = [
  { name: "Development", slug: "development" },
  { name: "Preview", slug: "preview" },
  { name: "Production", slug: "production" }
];

const initialSyncBehaviors = [
  {
    label: "不导入 - 覆盖 Vercel 中的所有值",
    value: IntegrationSyncBehavior.OVERWRITE_TARGET
  },
  {
    label: "导入 - 优先使用 Infisical 中的值",
    value: IntegrationSyncBehavior.PREFER_SOURCE
  }
];

export const VercelConfigurePage = () => {
  const navigate = useNavigate();
  const { mutateAsync, isPending: isLoading } = useCreateIntegration();
  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();
  const [selectedSourceEnvironment, setSelectedSourceEnvironment] = useState(
    currentProject.environments[0].slug
  );
  const [secretPath, setSecretPath] = useState("/");
  const [initialSyncBehavior, setInitialSyncBehavior] = useState<IntegrationSyncBehavior>(
    IntegrationSyncBehavior.PREFER_SOURCE
  );
  const [targetAppId, setTargetAppId] = useState("");
  const [targetEnvironment, setTargetEnvironment] = useState("");
  const [targetBranch, setTargetBranch] = useState("");

  const integrationAuthId = useSearch({
    from: ROUTE_PATHS.SecretManager.Integratons.VercelConfigurePage.id,
    select: (el) => el.integrationAuthId
  });

  const { data: integrationAuth } = useGetIntegrationAuthById((integrationAuthId as string) ?? "");
  const { data: integrationAuthApps, isPending: isIntegrationAuthAppsLoading } =
    useGetIntegrationAuthApps({
      integrationAuthId: (integrationAuthId as string) ?? "",
      teamId: integrationAuth?.teamId as string
    });

  const { data: customEnvironments } = useGetIntegrationAuthVercelCustomEnvironments({
    teamId: integrationAuth?.teamId as string,
    integrationAuthId: integrationAuthId as string
  });

  const { data: branches } = useGetIntegrationAuthVercelBranches({
    integrationAuthId: integrationAuthId as string,
    appId: targetAppId
  });

  const filteredBranches = branches?.filter((branchName) => branchName !== "main").concat();

  useEffect(() => {
    if (integrationAuthApps) {
      if (integrationAuthApps.length > 0) {
        setTargetAppId(integrationAuthApps[0].appId as string);
        setTargetEnvironment(vercelEnvironments[0].slug);
      } else {
        setTargetAppId("none");
        setTargetEnvironment(vercelEnvironments[0].slug);
      }
    }
  }, [integrationAuthApps]);

  const handleButtonClick = async () => {
    try {
      if (!integrationAuth?.id) return;

      const targetApp = integrationAuthApps?.find(
        (integrationAuthApp) => integrationAuthApp.appId === targetAppId
      );

      if (!targetApp || !targetApp.appId) return;

      const path =
        targetEnvironment === "preview" && targetBranch !== "" ? targetBranch : undefined;

      await mutateAsync({
        integrationAuthId: integrationAuth?.id,
        isActive: true,
        app: targetApp.name,
        appId: targetApp.appId,
        sourceEnvironment: selectedSourceEnvironment,
        targetEnvironment,
        path,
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

  const selectedVercelEnvironments = useMemo(() => {
    let selectedEnvironments = vercelEnvironments;

    const environments = customEnvironments?.find(
      (e) => e.appId === targetAppId
    )?.customEnvironments;

    if (environments && environments.length > 0) {
      selectedEnvironments = [
        ...selectedEnvironments,
        ...environments.map((env) => ({
          name: env.slug,
          slug: env.id
        }))
      ];
    }

    return selectedEnvironments;
  }, [targetAppId, customEnvironments]);

  return integrationAuth &&
    selectedSourceEnvironment &&
    integrationAuthApps &&
    targetAppId &&
    targetEnvironment ? (
    <div className="flex h-full w-full flex-col items-center justify-center gap-6">
      <PageTitle title="配置 Vercel 集成" />
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle>
            <img src="/images/integrations/Vercel.png" height={30} width={30} alt="Vercel 徽标" />
            Vercel 集成
            <DocumentationLinkBadge href="https://infisical.com/docs/integrations/cloud/vercel" />
          </CardTitle>
          <CardDescription>
            选择您希望同步到 Vercel 环境变量的 Infisical 环境或文件夹。
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Field>
            <FieldLabel htmlFor="VercelConfigurePage-field-1">
              Infisical 项目环境
            </FieldLabel>
            <Select
              value={selectedSourceEnvironment}
              onValueChange={(val) => setSelectedSourceEnvironment(val)}
            >
              <SelectTrigger
                id="VercelConfigurePage-field-1"
                aria-describedby="VercelConfigurePage-field-1-feedback"
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {currentProject?.environments.map((sourceEnvironment) => (
                  <SelectItem
                    value={sourceEnvironment.slug}
                    key={`azure-key-vault-environment-${sourceEnvironment.slug}`}
                  >
                    {sourceEnvironment.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field>
            <FieldLabel htmlFor="VercelConfigurePage-field-2">密钥路径</FieldLabel>
            <Input
              id="VercelConfigurePage-field-2"
              aria-describedby="VercelConfigurePage-field-2-feedback"
              value={secretPath}
              onChange={(evt) => setSecretPath(evt.target.value)}
              placeholder="请提供路径，默认为 /"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="VercelConfigurePage-field-3">Vercel 应用</FieldLabel>
            <Select
              value={targetAppId}
              onValueChange={(val) => {
                if (vercelEnvironments.every((env) => env.slug !== targetEnvironment)) {
                  setTargetEnvironment(vercelEnvironments[0].slug);
                }

                setTargetAppId(val);
              }}
              disabled={integrationAuthApps.length === 0}
            >
              <SelectTrigger
                id="VercelConfigurePage-field-3"
                aria-describedby="VercelConfigurePage-field-3-feedback"
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {integrationAuthApps.length > 0 ? (
                  integrationAuthApps.map((integrationAuthApp) => (
                    <SelectItem
                      value={integrationAuthApp.appId as string}
                      key={`target-app-${integrationAuthApp.appId as string}`}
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
            <FieldDescription id="VercelConfigurePage-field-3-feedback">
              <Tooltip>
                <TooltipTrigger asChild>
                  <span>
                    <span>找不到您要找的项目？</span>{" "}
                    <FontAwesomeIcon icon={faCircleInfo} className="text-muted" />
                  </span>
                </TooltipTrigger>
                <TooltipContent className="max-w-md">
                  {
                    "请在 Vercel 中导航至 Team > Integrations > Infisical > Settings > Manage Access，仔细检查 Infisical 的访问权限。"
                  }
                </TooltipContent>
              </Tooltip>
            </FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="VercelConfigurePage-field-4">Vercel 应用环境</FieldLabel>
            <Select value={targetEnvironment} onValueChange={(val) => setTargetEnvironment(val)}>
              <SelectTrigger
                id="VercelConfigurePage-field-4"
                aria-describedby="VercelConfigurePage-field-4-feedback"
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {selectedVercelEnvironments.map((vercelEnvironment) => (
                  <SelectItem
                    value={vercelEnvironment.slug}
                    key={`target-environment-${vercelEnvironment.slug}`}
                  >
                    {vercelEnvironment.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          {targetEnvironment === "preview" && filteredBranches && (
            <Field>
              <FieldLabel htmlFor="VercelConfigurePage-field-5">
                Vercel 预览分支（可选）
              </FieldLabel>
              <Select value={targetBranch} onValueChange={(val) => setTargetBranch(val)}>
                <SelectTrigger
                  id="VercelConfigurePage-field-5"
                  aria-describedby="VercelConfigurePage-field-5-feedback"
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {filteredBranches.map((branchName) => (
                    <SelectItem value={branchName} key={`target-branch-${branchName}`}>
                      {branchName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor="VercelConfigurePage-field-6">初始同步行为</FieldLabel>
            <Select
              value={initialSyncBehavior}
              onValueChange={(val) => setInitialSyncBehavior(val as IntegrationSyncBehavior)}
            >
              <SelectTrigger
                id="VercelConfigurePage-field-6"
                aria-describedby="VercelConfigurePage-field-6-feedback"
                className="w-full"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {initialSyncBehaviors.map((syncBehavior) => (
                  <SelectItem
                    value={syncBehavior.value}
                    key={`sync-behavior-${syncBehavior.value}`}
                  >
                    {syncBehavior.label}
                  </SelectItem>
                ))}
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
      <Alert variant="info" className="w-full max-w-lg">
        <InfoIcon />
        <AlertTitle>实用提示</AlertTitle>
        <AlertDescription>
          创建集成后，您的密钥将立即开始同步。这可能会导致 Infisical 中的密钥意外覆盖 Vercel 中的现有密钥。
        </AlertDescription>
      </Alert>
    </div>
  ) : (
    <div className="flex h-full w-full items-center justify-center">
      <PageTitle title="配置 Vercel 集成" />
      {isIntegrationAuthAppsLoading ? (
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
