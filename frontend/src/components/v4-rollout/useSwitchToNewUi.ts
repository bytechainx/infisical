import { useLocation, useNavigate, useParams, useRouteContext } from "@tanstack/react-router";

import { createNotification } from "@app/components/notifications";
import { setV4Preference } from "@app/helpers/v4AppFlag";
import { toV4Href } from "@app/helpers/v4Bridge";
import type { V4SwitchSource } from "@app/lib/analytics";

export const useSwitchToNewUi = (source: V4SwitchSource) => {
  const navigate = useNavigate();
  const location = useLocation();
  const sessionOrgId = useRouteContext({
    from: "/_authenticate",
    select: (context) => context.organizationId
  });
  // On an org page the token can still name the previous org until the page switches it.
  const pageOrgId = useParams({ strict: false, select: (params) => params.orgId });
  const orgId = pageOrgId ?? sessionOrgId;

  return () => {
    if (!setV4Preference(true, { source, orgId })) {
      createNotification({
        type: "error",
        text: "无法切换到新 UI。当前浏览器阻止了保存此设置。"
      });
      return;
    }
    const target = toV4Href(location.href);
    if (target !== location.href) {
      navigate({ href: target, replace: true });
      return;
    }
    createNotification({
      type: "info",
      text: "此页面尚未迁移至新版 UI，因此当前为您显示组织概览。"
    });
    navigate({ href: orgId ? toV4Href(`/organizations/${orgId}/projects`) : "/v4" });
  };
};
