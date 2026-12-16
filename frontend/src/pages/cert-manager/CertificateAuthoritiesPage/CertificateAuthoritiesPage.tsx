import { useNavigate, useSearch } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import { ProjectPermissionCan } from "@app/components/permissions";
import { PageHeader, Tabs, TabsContent, TabsList, TabsTrigger } from "@app/components/v3";
import { ProjectPermissionActions, ProjectPermissionSub, useOrganization } from "@app/context";
import { ProjectType } from "@app/hooks/api/projects/types";

import { CaSection } from "./components";
import { ExternalCaSection } from "./components/ExternalCaSection";

export enum CertificateAuthorityTab {
  Internal = "internal",
  External = "external"
}

export const CertificateAuthoritiesPage = () => {
  const navigate = useNavigate();
  const { currentOrg } = useOrganization();

  const selectedTab = useSearch({
    strict: false,
    select: (search) => search.selectedTab
  });

  const updateSelectedTab = (tab: CertificateAuthorityTab) => {
    navigate({
      to: "/organizations/$orgId/cert-manager/certificate-authorities",
      params: {
        orgId: currentOrg.id
      },
      search: (prev) => ({ ...prev, selectedTab: tab })
    });
  };

  return (
    <div className="mx-auto flex h-full flex-col justify-between bg-page text-foreground-inverse">
      <PageTitle title="证书颁发机构" />
      <div className="mx-auto mb-6 flex w-full max-w-8xl flex-col">
        <PageHeader
          scope={ProjectType.CertificateManager}
          title="证书颁发机构"
          description="定义用于签发证书的信任锚：包括您自建的内部 CA 以及连接的外部 CA。"
        />
        <ProjectPermissionCan
          renderGuardBanner
          I={ProjectPermissionActions.Read}
          a={ProjectPermissionSub.CertificateAuthorities}
        >
          <Tabs
            value={selectedTab ?? CertificateAuthorityTab.Internal}
            onValueChange={(tab) => updateSelectedTab(tab as CertificateAuthorityTab)}
          >
            <TabsList variant="project" aria-label="证书颁发机构部分">
              <TabsTrigger value={CertificateAuthorityTab.Internal}>内部</TabsTrigger>
              <TabsTrigger value={CertificateAuthorityTab.External}>外部</TabsTrigger>
            </TabsList>
            <TabsContent value={CertificateAuthorityTab.Internal}>
              <CaSection />
            </TabsContent>
            <TabsContent value={CertificateAuthorityTab.External}>
              <ExternalCaSection />
            </TabsContent>
          </Tabs>
        </ProjectPermissionCan>
      </div>
    </div>
  );
};
