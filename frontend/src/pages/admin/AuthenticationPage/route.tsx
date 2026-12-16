import { createFileRoute, linkOptions } from "@tanstack/react-router";

import { AuthenticationPage } from "./AuthenticationPage";

export const Route = createFileRoute(
  "/_authenticate/_inject-org-details/admin/_admin-layout/authentication"
)({
  component: AuthenticationPage,
  beforeLoad: async () => {
    return {
      breadcrumbs: [
        {
          label: "管理员",
          link: linkOptions({ to: "/admin" })
        },
        {
          label: "认证",
          link: linkOptions({
            to: "/admin/authentication"
          })
        }
      ]
    };
  }
});
