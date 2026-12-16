import { useState } from "react";
import { useTranslation } from "react-i18next";
import { faInfoCircle } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useNavigate, useSearch } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import { OrgPermissionGuardBanner } from "@app/components/permissions/OrgPermissionCan";
import {
  AccessRestrictedDialog,
  Button,
  LookingForOrgPageLink,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@app/components/v3";
import { PageHeader } from "@app/components/v3/platform";
import { ROUTE_PATHS } from "@app/const/routes";
import {
  OrgPermissionActions,
  OrgPermissionGroupActions,
  OrgPermissionIdentityActions,
  OrgPermissionMemberActions,
  OrgPermissionSubjects,
  useOrganization,
  useOrgPermission
} from "@app/context";
import { OrgAccessControlTabSections } from "@app/types/org";

import { OrgGroupsTab, OrgIdentityTab, OrgMembersTab, OrgRoleTabSection } from "./components";
import { UpgradePrivilegeSystemModal } from "./components/UpgradePrivilegeSystemModal/UpgradePrivilegeSystemModal";

export const AccessManagementPage = () => {
  const { t } = useTranslation();
  const { permission } = useOrgPermission();
  const { currentOrg, isSubOrganization } = useOrganization();

  const navigate = useNavigate({
    from: ROUTE_PATHS.Organization.AccessControlPage.path
  });
  const selectedTab = useSearch({
    from: ROUTE_PATHS.Organization.AccessControlPage.id,
    select: (el) => el.selectedTab,
    structuralSharing: true
  });

  const [isUpgradePrivilegeSystemModalOpen, setIsUpgradePrivilegeSystemModalOpen] = useState(false);

  const updateSelectedTab = (tab: string) => {
    navigate({
      search: { selectedTab: tab }
    });
  };

  const tabSections = [
    {
      key: OrgAccessControlTabSections.Member,
      label: "用户",
      isHidden: permission.cannot(OrgPermissionMemberActions.Read, OrgPermissionSubjects.Member),
      requirement: {
        action: OrgPermissionMemberActions.Read,
        subject: OrgPermissionSubjects.Member,
        scope: "org" as const
      },
      component: OrgMembersTab
    },
    {
      key: OrgAccessControlTabSections.Identities,
      label: "机器身份",
      isHidden: permission.cannot(
        OrgPermissionIdentityActions.Read,
        OrgPermissionSubjects.Identity
      ),
      requirement: {
        action: OrgPermissionIdentityActions.Read,
        subject: OrgPermissionSubjects.Identity,
        scope: "org" as const
      },
      component: OrgIdentityTab
    },
    {
      key: OrgAccessControlTabSections.Groups,
      label: "组",
      isHidden: permission.cannot(OrgPermissionGroupActions.Read, OrgPermissionSubjects.Groups),
      requirement: {
        action: OrgPermissionGroupActions.Read,
        subject: OrgPermissionSubjects.Groups,
        scope: "org" as const
      },
      component: OrgGroupsTab
    },
    {
      key: OrgAccessControlTabSections.Roles,
      label: "角色",
      isHidden: permission.cannot(OrgPermissionActions.Read, OrgPermissionSubjects.Role),
      requirement: {
        action: OrgPermissionActions.Read,
        subject: OrgPermissionSubjects.Role,
        scope: "org" as const
      },
      component: OrgRoleTabSection
    }
  ];

  const visibleTabSections = tabSections.filter((el) => !el.isHidden);
  const selectedTabSection = tabSections.find((tab) => tab.key === selectedTab);
  // A tab that exists but is permission-hidden is restricted (show the guard banner); an unknown
  // tab falls back to the first visible tab instead of showing the banner.
  const isSelectedTabRestricted = Boolean(selectedTabSection?.isHidden);
  const activeTab = selectedTabSection ? selectedTab : (visibleTabSections[0]?.key ?? selectedTab);

  return (
    <div className="mx-auto flex flex-col justify-between bg-page text-foreground-inverse">
      <PageTitle title={t("page-titles.access-control")} />
      <div className="mx-auto mb-6 w-full max-w-8xl">
        <PageHeader
          scope={isSubOrganization ? "namespace" : "org"}
          title={`${isSubOrganization ? "Sub-Organization" : "Organization"} 访问控制`}
          description={`管理您${isSubOrganization ? "sub-" : ""}组织资源中用户、用户组、角色和机器身份的细粒度访问权限。`}
        >
          <LookingForOrgPageLink page="accessControl" target="root" />
        </PageHeader>
        {!currentOrg.shouldUseNewPrivilegeSystem && (
          <div className="mt-4 mb-4 flex flex-col rounded-r border-l-2 border-l-project bg-label/5 px-4 py-2.5">
            <div className="mb-1 flex items-center text-sm">
              <FontAwesomeIcon icon={faInfoCircle} size="sm" className="mr-1.5 text-project" />
              您的组织正在使用旧版权限管理
            </div>
            <p className="mt-1 mb-2 text-sm text-label-secondary">
              我们开发了改进的权限管理系统，以更好地满足您的安全需求。升级到全新的基于权限的管理方式后，您可以明确指定谁可以修改特定访问级别，而无需依赖层级比较。
            </p>
            <Button
              variant={isSubOrganization ? "sub-org" : "org"}
              className="mt-2"
              onClick={() => setIsUpgradePrivilegeSystemModalOpen(true)}
            >
              了解更多并升级
            </Button>
          </div>
        )}
        <UpgradePrivilegeSystemModal
          isOpen={isUpgradePrivilegeSystemModalOpen}
          onOpenChange={setIsUpgradePrivilegeSystemModalOpen}
        />
        {visibleTabSections.length === 0 ? (
          <AccessRestrictedDialog missing={[(selectedTabSection ?? tabSections[0]).requirement]} />
        ) : (
          <Tabs value={activeTab} onValueChange={updateSelectedTab}>
            <TabsList
              variant={isSubOrganization ? "sub-org" : "org"}
              aria-label="组织访问控制板块"
            >
              {visibleTabSections.map(({ key, label }) => (
                <TabsTrigger value={key} key={`org-access-tab-${key}`}>
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
            {isSelectedTabRestricted ? (
              <OrgPermissionGuardBanner
                accessRestrictedMode="dialog"
                requirement={selectedTabSection?.requirement}
              />
            ) : (
              visibleTabSections.map(({ key, component: Component }) => (
                <TabsContent value={key} key={`org-access-tab-panel-${key}`}>
                  <Component />
                </TabsContent>
              ))
            )}
          </Tabs>
        )}
      </div>
    </div>
  );
};
