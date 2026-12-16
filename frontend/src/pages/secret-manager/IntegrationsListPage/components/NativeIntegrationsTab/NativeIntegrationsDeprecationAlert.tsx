import { Link } from "@tanstack/react-router";
import { TriangleAlertIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@app/components/v3";
import { NATIVE_INTEGRATION_DEPRECATION_DATE } from "@app/const/nativeIntegrationDeprecation";
import { ROUTE_PATHS } from "@app/const/routes";
import { useOrganization, useProject } from "@app/context";
import { IntegrationsListPageTabs } from "@app/types/integrations";

// Not dismissible: it is contextual to the deprecated tab rather than an interruption, so it stays
// visible while the user works through their integrations.
export const NativeIntegrationsDeprecationAlert = () => {
  const { currentOrg } = useOrganization();
  const { currentProject } = useProject();

  return (
    <Alert variant="warning" className="mb-4">
      <TriangleAlertIcon />
      <AlertTitle>迁移至密钥同步</AlertTitle>
      <AlertDescription className="inline">
        原生集成将于以下日期停用 {NATIVE_INTEGRATION_DEPRECATION_DATE}.{" "}
        <Link
          to={ROUTE_PATHS.SecretManager.IntegrationsListPage.path}
          params={{ orgId: currentOrg.id, projectId: currentProject.id }}
          search={{ selectedTab: IntegrationsListPageTabs.SecretSyncs }}
          className="inline underline hover:opacity-80"
        >
          密钥同步
        </Link>{" "}
        是推荐的新方式，用于将 Infisical 密钥同步至第三方服务，提供更多功能并支持所有原有服务。您现有的集成将继续同步，直至弃用日期。{" "}
        <a
          href="https://infisical.com/docs/integrations/secret-syncs/native-integrations-migration"
          target="_blank"
          rel="noreferrer"
          className="underline hover:opacity-80"
        >
          了解更多关于迁移至密钥同步的信息
        </a>
        .
      </AlertDescription>
    </Alert>
  );
};
