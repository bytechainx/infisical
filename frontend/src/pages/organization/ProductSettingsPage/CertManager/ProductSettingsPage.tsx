import { PageTitle } from "@app/components/PageTitle";
import { OrgPermissionCan } from "@app/components/permissions";
import { PageHeader } from "@app/components/v3/platform";
import {
  OrgPermissionCertManagerActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { ProjectType } from "@app/hooks/api/projects/types";

import { ProjectsSection } from "./ProjectsSection";

export const ProductSettingsPage = () => (
  <>
    <PageTitle title="产品设置" />
    <div className="mx-auto w-full max-w-8xl bg-page text-foreground-inverse">
      <PageHeader
        scope={ProjectType.CertificateManager}
        title="产品设置"
        description="管理您组织中的证书管理项目。"
      />
      <div className="flex flex-col gap-4 pb-8">
        <OrgPermissionCan
          renderGuardBanner
          I={OrgPermissionCertManagerActions.ManageInstance}
          a={OrgPermissionSubjects.CertManager}
        >
          <ProjectsSection />
        </OrgPermissionCan>
      </div>
    </div>
  </>
);
