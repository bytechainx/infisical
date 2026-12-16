import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RowLink } from "@infisical/cipher/ui/row-link";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useParams } from "@tanstack/react-router";

import { CodeSigningUpgradeIntent } from "@app/components/license/UpgradeGate/upgrade-intents";
import { PageTitle } from "@app/components/PageTitle";
import {
  ProjectPermissionCodeSigningActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import type { TSigner } from "@app/hooks/api/signers/types";
import { useDebounce } from "@app/hooks/useDebounce";

import { useProjectPermission } from "../../access/permissions";
import { RESTRICTED } from "../../access/ui";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { useUpgradeGate } from "../../license";
import { orgHref, useGo, v4Path } from "../../links";
import { CertManagerNotSetUp, useCertManagerProjectId } from "../components/certificate";
import { CreateSignerSheet } from "./create-signer-sheet";
import {
  CODE_SIGNING_DOCS,
  dateOnly,
  dateTime,
  SIGNERS_PAGE_SIZE,
  SignerStatusBadge
} from "./signer-shared";

const routeId = v4Path("/organizations/$orgId/cert-manager/code-signing/");

const SignersList = ({ orgId, projectId }: { orgId: string; projectId: string }) => {
  const go = useGo();
  const adapter = useV4Adapter("codeSigning");
  const { permission } = useProjectPermission(projectId);
  const { data: subscription } = adapter.useSubscription(orgId);
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize, showPagination] = usePageSize(
    "pkiCodeSigningSignersTable",
    SIGNERS_PAGE_SIZE
  );
  const [creating, setCreating] = useState(false);
  const { data, isPending, error } = adapter.useSigners({
    projectId,
    offset: (page - 1) * pageSize,
    limit: pageSize,
    search: debouncedSearch || undefined
  });
  const rows = data?.signers ?? [];
  const total = data?.totalCount ?? 0;
  const createReason = permission.can(
    ProjectPermissionCodeSigningActions.Create,
    ProjectPermissionSub.CodeSigners
  )
    ? undefined
    : RESTRICTED;

  const startCreate = () => {
    if (!subscription?.pkiCodeSigning) {
      openUpgradeGate({ intent: CodeSigningUpgradeIntent, paywallKey: "cert-manager.signers" });
      return;
    }
    setCreating(true);
  };

  const href = (signer: TSigner) => orgHref(orgId, `/cert-manager/code-signing/${signer.id}`);

  const columns: DataTableColumn<TSigner>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      minWidth: 200,
      text: (signer) => signer.name,
      secondary: (signer) => signer.description || undefined,
      render: (signer) => <RowLink link={go.link(href(signer))}>{signer.name}</RowLink>
    },
    {
      id: "status",
      header: "状态",
      width: 120,
      render: (signer) => <SignerStatusBadge signer={signer} />
    },
    {
      id: "commonName",
      header: "证书 CN",
      width: 220,
      render: (signer) => signer.certificateCommonName ?? "None",
      text: (signer) => signer.certificateCommonName ?? "None"
    },
    {
      id: "expiry",
      header: "证书到期时间",
      width: 160,
      render: (signer) =>
        signer.certificateNotAfter ? dateOnly(signer.certificateNotAfter) : "None",
      text: (signer) => (signer.certificateNotAfter ? dateOnly(signer.certificateNotAfter) : "None")
    },
    {
      id: "lastSigned",
      header: "上次签名",
      width: 170,
      render: (signer) => (signer.lastSignedAt ? dateTime(signer.lastSignedAt) : "Never"),
      text: (signer) => (signer.lastSignedAt ? dateTime(signer.lastSignedAt) : "Never")
    }
  ];

  let empty = (
    <EmptyState
      size="sm"
      icon="pen-nib"
      title="暂无签名者"
      description="创建签名者以开始对制品进行签名。"
      actions={
        <Button variant="outline" icon="plus" disabledReason={createReason} onClick={startCreate}>
          创建签名者
        </Button>
      }
    />
  );
  if (error)
    empty = (
      <EmptyState
        ghost={false}
        size="sm"
        icon="alert-c"
        title="无法加载签名者"
        description={error instanceof Error ? error.message : undefined}
      />
    );
  else if (debouncedSearch) empty = <NoResultsState onClear={() => setSearch("")} />;

  return (
    <Stack gap="toolbar">
      <Inline gap={12} align="center" wrap={false}>
        <Input
          icon="search"
          aria-label="搜索签名者"
          placeholder="按名称搜索签名者"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        <Button variant="accent" icon="plus" disabledReason={createReason} onClick={startCreate}>
          创建签名者
        </Button>
      </Inline>
      <DataTable
        label="签名者"
        rows={rows}
        columns={columns}
        loading={isPending && !error}
        getRowId={(signer) => signer.id}
        rowLabel={(signer) => signer.name}
        empty={empty}
        persistentStatus={total ? `${total} ${total === 1 ? "signer" : "signers"}` : undefined}
        pagination={
          showPagination(total) ? (
            <Pagination
              label="签名者页面"
              variant="compact"
              page={page}
              onPageChange={setPage}
              total={total}
              pageSize={pageSize}
              pageSizeOptions={[25, 50, 100]}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          ) : undefined
        }
      />
      <CreateSignerSheet
        open={creating}
        orgId={orgId}
        projectId={projectId}
        onClose={() => setCreating(false)}
      />
      {upgradeGate}
    </Stack>
  );
};

const Page = () => {
  const { orgId } = useParams({ from: routeId });
  const { projectId, isPending } = useCertManagerProjectId(orgId);
  if (isPending) return <Loader size="page" label="正在加载签名者" />;
  if (!projectId) return <CertManagerNotSetUp orgId={orgId} />;
  return (
    <Stack gap={24}>
      <PageHeader
        title="签名者"
        description="签名者由代码签名证书以及控制谁可使用该证书进行签名的成员和审批策略组成。"
        badges={<DocumentationLink href={CODE_SIGNING_DOCS.signers} subject="Signers" />}
      />
      <SignersList orgId={orgId} projectId={projectId} />
    </Stack>
  );
};

export const CodeSigningPage = () => (
  <TooltipProvider>
    <PageTitle title="代码签名" />
    <Page />
  </TooltipProvider>
);
