import { ErrorState } from "@infisical/cipher/patterns/error-state";
import { Button } from "@infisical/cipher/ui/button";
import { type ErrorComponentProps, useNavigate } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";
import { getBlockedMessage, isOrganizationBlockedError } from "@app/helpers/blocklist";
import { useLogoutUser } from "@app/hooks/api";

import { useErrorContext } from "./errorDetails";
import { v4Path } from "./links";
import { RequestAccessAction } from "./RequestAccessAction";

const ORG_BLOCKED_MESSAGE =
  "Access to this organization has been restricted. Contact support@infisical.com if you believe this is a mistake.";

const OrgBlockedActions = () => {
  const navigate = useNavigate();
  const logout = useLogoutUser();
  return (
    <>
      <Button variant="accent" asChild>
        <a href={`${v4Path("/login/select-organization")}?force=true`}>切换组织</a>
      </Button>
      <Button
        variant="outline"
        loading={logout.isPending}
        onClick={async () => {
          try {
            await logout.mutateAsync();
          } finally {
            navigate({ to: v4Path("/login") });
          }
        }}
      >
        退出登录
      </Button>
    </>
  );
};

export const V4ErrorPage = ({ error }: ErrorComponentProps) => {
  const { status, projectAccessDenied, projectId, details, homeHref } = useErrorContext(error);
  if (isOrganizationBlockedError(error))
    return (
      <>
        <PageTitle title="组织已被阻止" />
        <ErrorState
          preset="forbidden"
          description={getBlockedMessage(error) ?? ORG_BLOCKED_MESSAGE}
          details={details}
          actions={<OrgBlockedActions />}
        />
      </>
    );
  if (status === 403)
    return (
      <>
        <PageTitle title="访问被拒绝" />
        <ErrorState
          preset="forbidden"
          description={projectAccessDenied ? "您不是此项目的成员。" : undefined}
          details={details}
          homeHref={homeHref}
          actions={
            projectAccessDenied && projectId ? (
              <RequestAccessAction projectId={projectId} />
            ) : undefined
          }
        />
      </>
    );
  return (
    <>
      <PageTitle title="出错了" />
      <ErrorState preset="crash" error={error} details={details} homeHref={homeHref} />
    </>
  );
};
