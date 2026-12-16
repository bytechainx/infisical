import { createFileRoute, linkOptions } from "@tanstack/react-router";

import { AccessManagementPage } from "./AccessManagementPage";

export const Route = createFileRoute(
  "/_authenticate/_inject-org-details/admin/_admin-layout/access-management"
)({
  component: AccessManagementPage,
  beforeLoad: async () => {
    return {
      breadcrumbs: [
        {
          label: "管理员",
          link: linkOptions({ to: "/admin" })
        },
        {
          label: "访问控制",
          link: linkOptions({
            to: "/admin/access-management"
          })
        }
      ]
    };
  }
});
