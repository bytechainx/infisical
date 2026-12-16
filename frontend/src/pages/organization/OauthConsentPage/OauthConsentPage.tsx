import { ReactNode, useState } from "react";
import { useNavigate, useRouteContext, useSearch } from "@tanstack/react-router";
import { addSeconds, formatISO } from "date-fns";
import {
  ArrowLeftRightIcon,
  CheckCircle2,
  CheckIcon,
  InfoIcon,
  Loader2,
  TriangleAlertIcon,
  XIcon
} from "lucide-react";

import { createNotification } from "@app/components/notifications";
import { PageTitle } from "@app/components/PageTitle";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Alert,
  AlertDescription,
  AnimatedCollapse,
  Badge,
  Button,
  Card,
  CardDescription,
  CardTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
  OrgIcon,
  RadioGroup,
  RadioGroupItem,
  ScrollableContent,
  Skeleton
} from "@app/components/v3";
import { cn } from "@app/components/v3/utils";
import { SessionStorageKeys } from "@app/const";
import { useUser } from "@app/context";
import { SECRETS_MANAGEMENT_ACCESS_LEVELS } from "@app/helpers/oauthAccessLevels";
import { useGetOauthAuthorizeInfo, useOauthConsent } from "@app/hooks/api";
import {
  TOrgWithSubOrgs,
  useGetOrganizationById,
  useGetOrganizationsWithSubOrgs
} from "@app/hooks/api/organization/queries";
import { getSsoEnforcementError } from "@app/pages/auth/SelectOrgPage/SelectOrg.utils";

// The user picks one access level per product rather than individual scopes. A level is offered when the application
// asked for the scope it is named by (`requires`), and only scopes the application asked for are ever granted.
const PRODUCT_ACCESS = [
  {
    key: "secrets-management",
    product: "Secrets Management",
    levels: SECRETS_MANAGEMENT_ACCESS_LEVELS,
    // A capability is granted when any one of its scopes is. The MCP tools accept read in place of describe.
    capabilities: [
      {
        label: "列出项目、环境和文件夹",
        anyOf: ["secrets:describe", "secrets:read"]
      },
      { label: "查看密钥和元数据", anyOf: ["secrets:describe", "secrets:read"] },
      { label: "查看陈旧密钥等洞察信息", anyOf: ["secrets:describe", "secrets:read"] },
      { label: "查看审计日志", anyOf: ["secrets:describe", "secrets:read"] },
      { label: "列出动态密钥", anyOf: ["secrets:describe", "secrets:read"] },
      { label: "读取密钥值", anyOf: ["secrets:read"], isSensitive: true },
      { label: "创建和修改密钥", anyOf: ["secrets:write"], isSensitive: true },
      { label: "删除密钥", anyOf: ["secrets:write"], isSensitive: true },
      {
        label: "创建、修改和删除环境",
        anyOf: ["secrets:write"],
        isSensitive: true
      },
      { label: "创建、修改和删除密钥导入", anyOf: ["secrets:write"] },
      {
        label: "创建、修改和删除动态密钥，并为其关联网关",
        anyOf: ["secrets:write"],
        isSensitive: true
      },
      {
        label: "创建、续期和吊销动态密钥租约",
        anyOf: ["secrets:write"],
        isSensitive: true
      },
      { label: "创建文件夹和项目", anyOf: ["secrets:write"] }
    ]
  } as const
];

// Preselected when offered, least access first: reading secret values and writes are opted into.
const DEFAULT_LEVEL_ORDER = ["describe", "read", "full"];

// Long enough to pick an organization and pass its MFA or SSO before returning here.
const ORG_SWITCH_RETURN_TTL_SECONDS = 300;

const ConsentDetailRow = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex min-h-10 items-center justify-between gap-4 px-3.5 py-2">
    <dt className="shrink-0 text-xs text-accent">{label}</dt>
    <dd className="flex min-w-0 items-center justify-end gap-2 text-sm text-foreground">
      {children}
    </dd>
  </div>
);

export const OauthConsentPage = () => {
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [accessLevels, setAccessLevels] = useState<Record<string, string>>({});

  const navigate = useNavigate();
  const { user } = useUser();

  const search = useSearch({
    from: "/_authenticate/organization/oauth-consent"
  });

  const organizationId = useRouteContext({
    from: "/_authenticate",
    select: (el) => el.organizationId
  });

  const {
    data: authorizeInfo,
    isPending: isInfoPending,
    error: authorizeInfoError
  } = useGetOauthAuthorizeInfo(
    search.client_id,
    search.redirect_uri,
    search.scope,
    search.resource
  );

  // A public client is granted the organization the user is signed in to, so name it. A registered client is granted
  // the organization it belongs to, which this page does not know.
  const isPublicClient = Boolean(authorizeInfo?.publicClientHost);
  const { data: organization, isPending: isOrganizationPending } = useGetOrganizationById(
    organizationId ?? "",
    { enabled: isPublicClient && Boolean(organizationId) }
  );
  // The backend refuses consent for a public client from a sub-organization session, so the switcher offers only
  // parent organizations, and a request opened from a sub-organization must switch before it can be authorized.
  const isSubOrganizationSession =
    isPublicClient &&
    Boolean(organization?.rootOrgId) &&
    organization?.id !== organization?.rootOrgId;
  // A public client can only be granted the MCP server, which the backend refuses while the organization has it off.
  const isMcpTurnedOff = isPublicClient && organization?.mcpEnabled === false;
  const { data: userOrganizations } = useGetOrganizationsWithSubOrgs();
  const switchableOrganizations = (userOrganizations ?? []).filter(
    ({ id }) => id !== organizationId
  );
  const canSwitchOrganization = isPublicClient && switchableOrganizations.length > 0;
  const requestedScopes = (authorizeInfo?.requestedScopes ?? []).map(({ scope }) => scope);
  const requestedProducts = PRODUCT_ACCESS.map((productAccess) => ({
    ...productAccess,
    levels: productAccess.levels.filter(({ requires }) => requestedScopes.includes(requires))
  })).filter(({ levels }) => levels.length > 0);
  const getAccessLevel = ({ key, levels }: (typeof requestedProducts)[number]) =>
    accessLevels[key] ??
    DEFAULT_LEVEL_ORDER.find((level) => levels.some((offered) => offered.level === level)) ??
    levels[0].level;
  const getGrantedScopes = (productAccess: (typeof requestedProducts)[number]): string[] =>
    (
      productAccess.levels.find(({ level }) => level === getAccessLevel(productAccess))?.scopes ??
      []
    ).filter((scope) => requestedScopes.includes(scope));
  const grantedScopes = requestedProducts.flatMap(getGrantedScopes);
  const isNothingGranted = requestedScopes.length > 0 && grantedScopes.length === 0;

  const isGrantingSecretValues = isPublicClient && grantedScopes.includes("secrets:read");

  const { mutateAsync: consentOauth, isPending: isConsenting } = useOauthConsent();

  // The backend validates client + redirect URI when fetching authorize info. Until that
  // succeeds we must not trust the redirect_uri from the URL (otherwise Deny is an open redirect).
  const isRequestValidated = !isInfoPending && Boolean(authorizeInfo) && !authorizeInfoError;

  // This client requires PKCE but the request did not include a code_challenge. Surface it
  // before the user consents instead of failing the authorize call afterwards.
  const isPkceMissing = Boolean(authorizeInfo?.requirePkce) && !search.code_challenge;

  const clientName = authorizeInfo?.clientName ?? "Application";

  const handleAuthorize = async () => {
    const { callbackUrl } = await consentOauth({
      clientId: search.client_id,
      redirectUri: search.redirect_uri,
      state: search.state,
      codeChallenge: search.code_challenge,
      codeChallengeMethod: search.code_challenge_method,
      scope: grantedScopes.join(" "),
      resource: search.resource
    });

    setIsRedirecting(true);
    window.location.href = callbackUrl;
  };

  const handleDeny = () => {
    // Only redirect once the backend has confirmed the redirect_uri is registered for this client
    if (!isRequestValidated) return;

    const denyUrl = new URL(search.redirect_uri);
    denyUrl.searchParams.set("error", "access_denied");
    if (search.state) denyUrl.searchParams.set("state", search.state);
    window.location.href = denyUrl.toString();
  };

  // The organization picker selects `org_id` as it loads, which issues a session token for that organization (after
  // MFA when required) and then returns to the stored URL. Naming the organization keeps the picker's list, which
  // includes sub-organizations, out of the way. SSO enforcement is checked first because it would open that list.
  const handleSwitchOrganization = (targetOrganization: TOrgWithSubOrgs) => {
    const ssoEnforcementError = getSsoEnforcementError(targetOrganization);
    if (ssoEnforcementError) {
      createNotification({ text: ssoEnforcementError, type: "error" });
      return;
    }

    sessionStorage.setItem(
      SessionStorageKeys.ORG_LOGIN_SUCCESS_REDIRECT_URL,
      JSON.stringify({
        expiry: formatISO(addSeconds(new Date(), ORG_SWITCH_RETURN_TTL_SECONDS)),
        data: window.location.href
      })
    );
    navigate({ to: "/login/select-organization", search: { org_id: targetOrganization.id } });
  };

  if (isRedirecting) {
    return (
      <>
        <PageTitle title="授权应用" />
        <div className="flex min-h-dvh flex-col items-center justify-center bg-page">
          <Card className="w-full max-w-md items-center text-center">
            <div className="flex size-16 items-center justify-center rounded-full bg-success/10">
              <CheckCircle2 className="size-8 text-success" />
            </div>
            <CardTitle className="justify-center">授权成功</CardTitle>
            <CardDescription className="flex items-center justify-center gap-2">
              <Loader2 className="size-3.5 animate-spin" />
              正在重定向回应用
            </CardDescription>
          </Card>
        </div>
      </>
    );
  }

  const renderHeader = () => (
    <div className="flex flex-col items-center gap-3 text-center">
      <div className="flex items-center gap-3">
        <div className="flex size-13 items-center justify-center rounded-lg border border-border bg-container text-xl text-foreground">
          {isInfoPending ? (
            <Skeleton className="size-5" />
          ) : (
            clientName.trim().charAt(0).toUpperCase()
          )}
        </div>
        <div aria-hidden className="flex items-center gap-1 text-muted">
          <span className="w-3.5 border-t border-dashed border-current" />
          <ArrowLeftRightIcon className="size-3.5" />
          <span className="w-3.5 border-t border-dashed border-current" />
        </div>
        <div className="flex size-13 items-center justify-center rounded-lg border border-border bg-container">
          <img src="/images/gradientLogo.svg" className="w-7" alt="Infisical" />
        </div>
      </div>
      {isInfoPending ? (
        <div className="flex w-full flex-col items-center gap-2">
          <Skeleton className="h-6 w-1/3" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : (
        <div className="flex flex-col items-center gap-1">
          <h1 className="font-alliance text-xl font-normal text-foreground">
            {authorizeInfo ? clientName : "授权应用"}
          </h1>
          <p className="max-w-84 text-sm text-label">
            {authorizeInfo
              ? "想要访问您的 Infisical 组织并代表您执行操作。"
              : "外部应用正在请求访问您的 Infisical 账户。"}
          </p>
        </div>
      )}
    </div>
  );

  const renderDetails = () => {
    if (isInfoPending) return <Skeleton className="h-40 w-full" />;
    if (!authorizeInfo) return null;

    return (
      <div className="flex flex-col gap-2">
        <dl className="divide-y divide-border rounded-lg border border-border bg-container">
          {isPublicClient && (
            <ConsentDetailRow label="组织">
              <OrgIcon aria-hidden className="size-3.5 shrink-0 text-org" />
              {isOrganizationPending ? (
                <Skeleton className="h-4 w-20" />
              ) : (
                <span className="min-w-0 truncate">{organization?.name}</span>
              )}
              {canSwitchOrganization && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="link" size="xs" className="text-org" isDisabled={isConsenting}>
                      切换
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="max-w-72 min-w-48">
                    {switchableOrganizations.map((switchableOrganization) => (
                      <DropdownMenuItem
                        key={switchableOrganization.id}
                        onClick={() => handleSwitchOrganization(switchableOrganization)}
                      >
                        <OrgIcon className="text-org" />
                        <span className="min-w-0 truncate">{switchableOrganization.name}</span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </ConsentDetailRow>
          )}
          <ConsentDetailRow label="账户">
            <span className="min-w-0 truncate">{user.email || user.username}</span>
          </ConsentDetailRow>
          <ConsentDetailRow label="应用">
            <span className="min-w-0 truncate">{clientName}</span>
            {/* The name comes from the application's own metadata document, so any site can claim any name. */}
            {isPublicClient && <Badge variant="warning">自主上报</Badge>}
          </ConsentDetailRow>
          {isRequestValidated && (
            <ConsentDetailRow label="重定向至">
              <code
                title={search.redirect_uri}
                className="min-w-0 truncate font-mono text-xs text-foreground"
              >
                {search.redirect_uri}
              </code>
            </ConsentDetailRow>
          )}
        </dl>
        {isPublicClient && (
          <p className="flex gap-2 text-xs text-accent">
            <InfoIcon aria-hidden className="mt-px size-3.5 shrink-0" />
            <span>
              Infisical 无法验证此应用的名称，这{" "}
              {authorizeInfo.publicClientHost} 提供。仅当您从以下位置发起此次登录时才继续： {clientName}.
            </span>
          </p>
        )}
        {!isPublicClient && authorizeInfo.clientDescription && (
          <p className="text-xs text-accent">{authorizeInfo.clientDescription}</p>
        )}
      </div>
    );
  };

  const renderAccess = () => {
    if (isInfoPending) return <Skeleton className="h-72 w-full" />;
    if (!authorizeInfo) return null;

    if (requestedProducts.length === 0) {
      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-4">
            <p className="text-sm font-medium text-foreground">账户访问权限</p>
            <p className="text-xs text-accent">在您现有的权限范围内</p>
          </div>
          <p className="text-sm text-label">
            {clientName} 将能够使用您现有的 Infisical 权限代表您执行操作，直到您吊销其会话。
          </p>
        </div>
      );
    }

    return requestedProducts.map((productAccess) => {
      const productScopes = getGrantedScopes(productAccess);
      const capabilities = productAccess.capabilities.map((capability) => ({
        ...capability,
        isSensitive: "isSensitive" in capability && capability.isSensitive,
        isGranted: capability.anyOf.some((scope) => productScopes.includes(scope))
      }));
      const grantedCount = capabilities.filter(({ isGranted }) => isGranted).length;

      return (
        <div key={productAccess.key} className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-4">
            <p
              id={`oauth-access-${productAccess.key}`}
              className="text-sm font-medium text-foreground"
            >
              {productAccess.product} 访问
            </p>
            <p className="text-xs text-accent">在您现有的权限范围内</p>
          </div>
          <RadioGroup
            aria-labelledby={`oauth-access-${productAccess.key}`}
            value={getAccessLevel(productAccess)}
            onValueChange={(level) =>
              setAccessLevels((prev) => ({
                ...prev,
                [productAccess.key]: level
              }))
            }
          >
            {productAccess.levels.map(({ level, title, badge, description }) => (
              <FieldLabel
                key={level}
                htmlFor={`oauth-access-${productAccess.key}-${level}`}
                variant="org"
                className="has-[>[data-slot=field]]:bg-container [&>*]:data-[slot=field]:px-3.5 [&>*]:data-[slot=field]:py-3"
              >
                <Field orientation="horizontal" className="gap-3">
                  <RadioGroupItem value={level} id={`oauth-access-${productAccess.key}-${level}`} />
                  <FieldContent className="gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <FieldTitle>{title}</FieldTitle>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </div>
                    <FieldDescription className="text-xs text-label">
                      {description}
                    </FieldDescription>
                  </FieldContent>
                </Field>
              </FieldLabel>
            ))}
          </RadioGroup>
          <Accordion
            type="single"
            collapsible
            defaultValue="capabilities"
            variant="ghost"
            className="rounded-lg border border-border"
          >
            <AccordionItem value="capabilities">
              <AccordionTrigger className="flex-row-reverse justify-between px-3.5 text-xs data-[state=open]:border-b">
                <span>
                  查看 {clientName} 可以执行的操作{" "}
                  <span className="text-accent">
                    ({grantedCount} 共 {capabilities.length})
                  </span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="px-3.5 group-data-[variant=ghost]/accordion:pb-2">
                <ScrollableContent
                  aria-label={`${clientName} 可执行的操作`}
                  size="sm"
                  edgeBehavior="fade"
                  outline={false}
                >
                  <ul>
                    {capabilities.map(({ label, isGranted, isSensitive }) => (
                      <li
                        key={label}
                        className={cn(
                          "flex min-h-7.5 items-center gap-2.5 text-sm",
                          isGranted ? "text-foreground" : "text-muted"
                        )}
                      >
                        {isGranted ? (
                          <CheckIcon aria-hidden className="size-3.5 shrink-0 text-success" />
                        ) : (
                          <XIcon aria-hidden className="size-3.5 shrink-0 text-muted" />
                        )}
                        <span className="sr-only">{isGranted ? "允许：" : "不允许："}</span>
                        <span className="min-w-0 flex-1">{label}</span>
                        {isGranted && isSensitive && <Badge variant="warning">敏感</Badge>}
                      </li>
                    ))}
                  </ul>
                </ScrollableContent>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      );
    });
  };

  return (
    <div className="flex h-dvh flex-col items-center overflow-y-auto bg-page px-4 py-10">
      <PageTitle title="授权应用" />
      <link rel="icon" href="/infisical.ico" />

      <Card className="my-auto w-full max-w-md shrink-0 gap-5 p-6 pt-7">
        {renderHeader()}
        {renderDetails()}

        <div>
          {renderAccess()}
          <AnimatedCollapse isOpen={isGrantingSecretValues} variant="subtle">
            <div className="pt-5">
              <Alert
                variant="warning"
                className="rounded-lg px-4 [&_[data-slot=alert-description]]:text-foreground"
              >
                <TriangleAlertIcon />
                <AlertDescription>
                  {clientName} 将有权读取密钥值。使用“仅描述”访问权限可避免密钥值离开 Infisical。
                </AlertDescription>
              </Alert>
            </div>
          </AnimatedCollapse>
        </div>

        {!isInfoPending && authorizeInfoError && (
          <Alert variant="danger">
            <AlertDescription>
              {(authorizeInfoError as { response?: { data?: { message?: string } } })?.response
                ?.data?.message || "此授权请求无效。"}
            </AlertDescription>
          </Alert>
        )}
        {isRequestValidated && isSubOrganizationSession && (
          <Alert variant="danger">
            <AlertDescription>
              您可以授权 {clientName} 仅可从父组织执行。请切换到父组织以继续。
            </AlertDescription>
          </Alert>
        )}
        {isRequestValidated && isMcpTurnedOff && (
          <Alert variant="danger">
            <AlertDescription>
              MCP 访问已对以下对象关闭： {organization?.name}。组织管理员可在组织设置中重新开启。
            </AlertDescription>
          </Alert>
        )}
        {isRequestValidated && isPkceMissing && (
          <Alert variant="danger">
            <AlertDescription>
              此应用需要 PKCE，但授权请求缺少 code challenge。应用必须在启用 PKCE 的情况下发起请求。
            </AlertDescription>
          </Alert>
        )}

        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-[1fr_2fr] gap-2">
            <Button
              variant="outline"
              isFullWidth
              onClick={handleDeny}
              isDisabled={isConsenting || !isRequestValidated}
            >
              拒绝
            </Button>
            <Button
              variant="org"
              isFullWidth
              className="min-w-0"
              onClick={handleAuthorize}
              isPending={isConsenting}
              isDisabled={
                isConsenting ||
                !isRequestValidated ||
                isPkceMissing ||
                isNothingGranted ||
                isSubOrganizationSession ||
                isMcpTurnedOff
              }
            >
              <span className="truncate">
                {authorizeInfo ? `授权 ${clientName}` : "授权"}
              </span>
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
};
