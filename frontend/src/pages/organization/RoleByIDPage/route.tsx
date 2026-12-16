import { createFileRoute, linkOptions } from "@tanstack/react-router";

import { OrgAccessControlTabSections } from "@app/types/org";

import { RoleByIDPage } from "./RoleByIDPage";

export const Route = createFileRoute(
  "/_authenticate/_inject-org-details/_org-layout/organizations/$orgId/roles/$roleId"
)({
  component: RoleByIDPage,
  context: ({ params }) => ({
    breadcrumbs: [
      {
        label: "访问控制",
        link: linkOptions({
          to: "/organizations/$orgId/access-management",
          params: { orgId: params.orgId },
          search: { selectedTab: OrgAccessControlTabSections.Roles }
        })
      },
      {
        label: "角色"
      }
    ]
  })
});
