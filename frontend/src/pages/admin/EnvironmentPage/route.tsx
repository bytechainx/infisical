import { createFileRoute, linkOptions } from "@tanstack/react-router";

import { EnvironmentPage } from "./EnvironmentPage";

export const Route = createFileRoute(
  "/_authenticate/_inject-org-details/admin/_admin-layout/environment"
)({
  component: EnvironmentPage,
  beforeLoad: () => {
    return {
      breadcrumbs: [
        {
          label: "管理员",
          link: linkOptions({ to: "/admin" })
        },
        {
          label: "环境",
          link: linkOptions({
            to: "/admin/environment"
          })
        }
      ]
    };
  }
});
