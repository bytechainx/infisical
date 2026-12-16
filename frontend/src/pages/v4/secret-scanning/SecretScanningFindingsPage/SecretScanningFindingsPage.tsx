import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import {
  ProjectPermissionSecretScanningFindingActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { SecretScanningFindingStatus } from "@app/hooks/api/secretScanningV2/enums";

import { useProjectPermission } from "../../access/permissions";
import { AccessRestricted, projectPermission } from "../../access/ui";
import { useValueSearch } from "../../components/secret-value-search/use-value-search";
import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";
import { FindingsTable } from "../components/findings";

const route = v4Path("/organizations/$orgId/secret-scanning/findings");

const Findings = ({ projectId }: { projectId: string }) => {
  const navigate = useNavigate({ from: route });
  const search = useSearch({ from: route });
  const { data: unresolved = 0 } =
    useV4Adapter("secretScanning").useUnresolvedFindingCount(projectId);
  const { permission, isPending } = useProjectPermission(projectId);
  const valueSearch = useValueSearch();

  const header = (
    <>
      <PageHeader
        title="发现项"
        description="在所有数据源中检测到的密钥。"
        actions={
          valueSearch.canSearch &&
          valueSearch.hasPlan && (
            <Button variant="outline" icon="search" onClick={valueSearch.open}>
              查看值的存储位置
            </Button>
          )
        }
        badges={
          <Inline gap={8} align="center">
            <DocumentationLink
              href="https://infisical.com/docs/documentation/platform/secret-scanning/findings"
              subject="findings"
            />
            {unresolved > 0 && (
              <Badge tone="warn" dot>
                {unresolved} 需要注意
              </Badge>
            )}
          </Inline>
        }
      />
      {valueSearch.element}
    </>
  );

  if (isPending) return <Loader size="page" label="正在加载发现结果" />;
  if (
    !permission.can(
      ProjectPermissionSecretScanningFindingActions.Read,
      ProjectPermissionSub.SecretScanningFindings
    )
  )
    return (
      <Stack gap={24}>
        {header}
        <AccessRestricted
          missing={[
            projectPermission(
              ProjectPermissionSecretScanningFindingActions.Read,
              ProjectPermissionSub.SecretScanningFindings
            )
          ]}
        />
      </Stack>
    );

  return (
    <Stack gap={24}>
      {header}
      <FindingsTable
        projectId={projectId}
        filters={{
          status: search.status ?? SecretScanningFindingStatus.Unresolved,
          dataSourceId: search.dataSourceId,
          resourceId: search.resourceId
        }}
        onFiltersChange={(change) =>
          navigate({ search: (prev) => ({ ...prev, ...change }), replace: true })
        }
      />
    </Stack>
  );
};

const SecretScanningFindingsPageContent = () => {
  const { orgId } = useParams({ from: route });
  const { data: projectId } = useV4Adapter("secretScanning").useProjectId(orgId);
  if (!projectId) return <Loader size="page" label="正在加载发现结果" />;
  return <Findings projectId={projectId} />;
};

export const SecretScanningFindingsPage = () => (
  <>
    <PageTitle title="密钥扫描发现" />
    <SecretScanningFindingsPageContent />
  </>
);
