import { useState } from "react";
import { subject } from "@casl/ability";
import { Button } from "@infisical/cipher/ui/button";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Icon } from "@infisical/cipher/ui/icon";
import { Stack } from "@infisical/cipher/ui/layout";
import { Loader } from "@infisical/cipher/ui/loader";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { CellLink, RowLink } from "@infisical/cipher/ui/row-link";
import { useParams } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import {
  ProjectPermissionCertificateProfileActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { IssuerType, type TCertificateProfile } from "@app/hooks/api/certificateProfiles/types";

import { useProjectPermission } from "../../access/permissions";
import { saved } from "../../access/toast";
import { AccessRestricted, Muted, projectPermission, RESTRICTED } from "../../access/ui";
import { copyText } from "../../clipboard";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { orgHref, useGo, v4Path } from "../../links";
import { CertManagerNotSetUp, useCertManagerProjectId } from "../components/certificate";
import { DeleteProfileDialog } from "../components/delete-dialogs";
import { PROFILE_DOCS } from "../components/policy-model";
import { CertificateProfileSheet } from "../components/profile-sheet";

const routeId = v4Path("/organizations/$orgId/cert-manager/certificate-profiles/");

type Editing = { profile?: TCertificateProfile; mode: "create" | "edit" | "clone" };

const PolicyCell = ({ orgId, policyId }: { orgId: string; policyId: string }) => {
  const go = useGo();
  const { data: policy } = useV4Adapter("pkiPolicies").usePolicy({ policyId });
  return (
    <CellLink link={go.link(orgHref(orgId, `/cert-manager/certificate-policies/${policyId}`))}>
      {policy?.name ?? policyId}
    </CellLink>
  );
};

const ProfileList = ({ orgId, projectId }: { orgId: string; projectId: string }) => {
  const go = useGo();
  const { permission } = useProjectPermission(projectId);
  const pki = useV4Adapter("pkiPolicies");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize, showPagination] = usePageSize("pkiCertificateProfilesTable", 20);
  const [editing, setEditing] = useState<Editing>();
  const [deleting, setDeleting] = useState<TCertificateProfile>();
  const { data, isPending, error } = pki.useProfiles({
    limit: pageSize,
    offset: (page - 1) * pageSize,
    includeConfigs: true
  });
  const { data: authorities = [] } = useV4Adapter("certificates").useCertificateAuthorities();
  const rows = data?.certificateProfiles ?? [];
  const total = data?.totalCount ?? 0;
  const canCreate = permission.can(
    ProjectPermissionCertificateProfileActions.Create,
    ProjectPermissionSub.CertificateProfiles
  );
  const blocked = (
    action: ProjectPermissionCertificateProfileActions,
    profile: TCertificateProfile
  ) =>
    permission.can(
      action,
      subject(ProjectPermissionSub.CertificateProfiles, { slug: profile.slug })
    )
      ? undefined
      : RESTRICTED;
  const issuerName = (profile: TCertificateProfile) => {
    if (profile.issuerType === IssuerType.SELF_SIGNED) return "Self-signed";
    return (
      authorities.find((ca) => ca.id === profile.caId)?.name ??
      profile.certificateAuthority?.name ??
      profile.caId ??
      ""
    );
  };

  const columns: DataTableColumn<TCertificateProfile>[] = [
    {
      id: "name",
      header: "名称",
      primary: true,
      grow: true,
      text: (profile) => profile.slug,
      secondary: (profile) => profile.description || undefined,
      render: (profile) => (
        <RowLink link={go.link(orgHref(orgId, `/cert-manager/certificate-profiles/${profile.id}`))}>
          {profile.slug}
        </RowLink>
      )
    },
    {
      id: "issuer",
      header: "签发 CA",
      width: 240,
      text: issuerName,
      render: (profile) =>
        profile.issuerType === IssuerType.SELF_SIGNED ? (
          <Muted>自签名</Muted>
        ) : (
          issuerName(profile)
        )
    },
    {
      id: "policy",
      header: "证书策略",
      width: 240,
      render: (profile) => <PolicyCell orgId={orgId} policyId={profile.certificatePolicyId} />
    }
  ];

  const empty = error ? (
    <EmptyState
      ghost={false}
      size="sm"
      icon="alert-c"
      title="无法加载证书配置文件"
      description={error instanceof Error ? error.message : undefined}
    />
  ) : (
    <EmptyState
      size="sm"
      icon="file-badge"
      title="暂无证书配置文件"
      description="创建配置文件，开始为应用签发证书。"
      actions={
        canCreate ? (
          <Button variant="outline" icon="plus" onClick={() => setEditing({ mode: "create" })}>
            创建配置文件
          </Button>
        ) : undefined
      }
    />
  );

  return (
    <Stack gap={24}>
      <PageHeader
        title="证书配置文件"
        description="每个配置文件都会将策略与证书颁发机构或自签名配对，类似于 AD CS 中的证书模板。"
        badges={<DocumentationLink href={PROFILE_DOCS} subject="Certificate profiles" />}
        actions={
          <Button
            variant="accent"
            icon="plus"
            disabledReason={canCreate ? undefined : RESTRICTED}
            onClick={() => setEditing({ mode: "create" })}
          >
            创建配置文件
          </Button>
        }
      />
      <DataTable
        label="证书配置文件"
        rows={rows}
        columns={columns}
        loading={isPending && !error}
        getRowId={(profile) => profile.id}
        rowLabel={(profile) => profile.slug}
        empty={empty}
        persistentStatus={total ? `${total} ${total === 1 ? "profile" : "profiles"}` : undefined}
        rowActions={{
          renderMenu: (profile) => {
            const editBlocked = blocked(ProjectPermissionCertificateProfileActions.Edit, profile);
            const deleteBlocked = blocked(
              ProjectPermissionCertificateProfileActions.Delete,
              profile
            );
            return (
              <>
                <DropdownMenuItem
                  onSelect={async () => {
                    if (await copyText(profile.id)) saved("Profile ID copied");
                  }}
                >
                  <Icon name="copy" />
                  复制配置文件 ID
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabledReason={editBlocked}
                  onSelect={() => setEditing({ profile, mode: "edit" })}
                >
                  <Icon name="pencil" />
                  编辑配置文件
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabledReason={canCreate ? undefined : RESTRICTED}
                  onSelect={() => setEditing({ profile, mode: "clone" })}
                >
                  <Icon name="plus" />
                  克隆配置文件
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  variant="destructive"
                  disabledReason={deleteBlocked}
                  onSelect={() => setDeleting(profile)}
                >
                  <Icon name="trash" />
                  删除配置文件
                </DropdownMenuItem>
              </>
            );
          }
        }}
        pagination={
          showPagination(total) ? (
            <Pagination
              label="证书配置文件页面"
              variant="compact"
              page={page}
              onPageChange={setPage}
              total={total}
              pageSize={pageSize}
              pageSizeOptions={[20, 50, 100]}
              onPageSizeChange={(next) => {
                setPageSize(next);
                setPage(1);
              }}
            />
          ) : undefined
        }
      />
      {editing && (
        <CertificateProfileSheet
          projectId={projectId}
          profile={editing.profile}
          mode={editing.mode}
          onClose={() => setEditing(undefined)}
        />
      )}
      <DeleteProfileDialog
        profile={deleting}
        onClose={() => setDeleting(undefined)}
        onDeleted={() => {
          if (rows.length === 1 && page > 1) setPage(page - 1);
        }}
      />
    </Stack>
  );
};

const Page = () => {
  const { orgId } = useParams({ from: routeId });
  const { projectId, isPending: isResolving } = useCertManagerProjectId(orgId);
  const { permission, isPending: isCheckingAccess } = useProjectPermission(projectId ?? "");
  if (isResolving || (projectId && isCheckingAccess))
    return <Loader size="page" label="正在加载证书配置文件" />;
  if (!projectId) return <CertManagerNotSetUp orgId={orgId} />;
  if (
    !permission.can(
      ProjectPermissionCertificateProfileActions.Read,
      ProjectPermissionSub.CertificateProfiles
    )
  )
    return (
      <AccessRestricted
        missing={[
          projectPermission(
            ProjectPermissionCertificateProfileActions.Read,
            ProjectPermissionSub.CertificateProfiles
          )
        ]}
      />
    );
  return <ProfileList orgId={orgId} projectId={projectId} />;
};

export const CertificateProfilesPage = () => (
  <>
    <PageTitle title="证书配置文件" />
    <Page />
  </>
);
