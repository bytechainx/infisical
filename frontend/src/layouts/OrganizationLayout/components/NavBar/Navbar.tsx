import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  Book,
  Check,
  ChevronLeft,
  CircleHelp,
  Clipboard,
  ExternalLink,
  Github,
  Info,
  LogOut,
  Mail,
  MessagesSquare,
  Monitor,
  Moon,
  Plus,
  Settings,
  Sun,
  User,
  UserPlus,
  Users
} from "lucide-react";
import { twMerge } from "tailwind-merge";

import { AnnouncementNavButton } from "@app/components/announcements/AnnouncementNavButton";
import { Mfa } from "@app/components/auth/Mfa";
import { createNotification } from "@app/components/notifications";
import { NewSubOrganizationModal } from "@app/components/organization/NewSubOrganizationModal";
import { OrgPermissionCan } from "@app/components/permissions";
import SecurityClient from "@app/components/utilities/SecurityClient";
import {
  Badge,
  Button,
  ButtonGroup,
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  InstanceIcon,
  OrgIcon,
  SubOrgIcon,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { SidebarTrigger } from "@app/components/v3/generic/Sidebar";
import { useSwitchToNewUi, useV4Rollout } from "@app/components/v4-rollout";
import { envConfig } from "@app/config/env";
import {
  OrgPermissionMemberActions,
  OrgPermissionSubjects,
  useOrganization,
  useOrgPermission,
  useServerConfig,
  useSubscription,
  useUser
} from "@app/context";
import { OrgPermissionSubOrgActions } from "@app/context/OrgPermissionContext/types";
import { type Theme, useTheme } from "@app/context/ThemeContext";
import { copyToClipboard } from "@app/helpers/clipboard";
import { isInfisicalCloud } from "@app/helpers/platform";
import { useActiveProduct, useToggle } from "@app/hooks";
import { subOrganizationsQuery, useGetOrganizations, useLogoutUser } from "@app/hooks/api";
import { authKeys, fetchAuthToken, selectOrganization } from "@app/hooks/api/auth/queries";
import { MfaMethod } from "@app/hooks/api/auth/types";
import { getAuthToken } from "@app/hooks/api/reactQuery";
import { Organization } from "@app/hooks/api/types";
import { AuthMethod } from "@app/hooks/api/users/types";
import {
  NavbarBlock,
  NavbarSwitcher,
  NavbarSwitcherContent,
  NavbarSwitcherTrigger
} from "@app/layouts/NavbarSwitcher";
import {
  ApplicationSelect,
  ProjectSelect
} from "@app/layouts/ProjectLayout/components/ProjectSelect";
import { TypeSelect } from "@app/layouts/ProjectLayout/components/TypeSelect";
import { navigateUserToOrg } from "@app/pages/auth/LoginPage/Login.utils";

import { ServerAdminsPanel } from "../ServerAdminsPanel/ServerAdminsPanel";
import { NavbarPageBreadcrumbs } from "./NavbarPageBreadcrumbs";
import { NotificationDropdown } from "./NotificationDropdown";
import { VersionBadge } from "./VersionBadge";

const getFormattedSupportEmailLink = (variables: {
  org_id: string;
  domain: string;
  root_org_id?: string;
}) => {
  const email = "support@infisical.com";

  const body = `Hello Infisical Support Team,

Issue Details:
[What you did]
[What you expected to happen]
[What actually happened]
[Any error request IDs]
[Any supporting screenshots or video recording of the issue/request at hand]

Account Info:
- Organization ID: ${variables.org_id}
${variables.root_org_id ? `- Root Organization ID: ${variables.root_org_id}` : ""}
- Domain: ${variables.domain}

Thank you,
[Your Name]`;

  return `mailto:${email}?body=${encodeURIComponent(body)}`;
};

export const INFISICAL_SUPPORT_OPTIONS = [
  [MessagesSquare, "Support Forum", () => "https://community.infisical.com"],
  [
    Book,
    "Read Docs",
    () => "https://infisical.com/docs/documentation/getting-started/introduction"
  ],
  [Github, "GitHub Issues", () => "https://github.com/Infisical/infisical/issues"],
  [Mail, "Email Support", getFormattedSupportEmailLink],
  [Users, "Instance Admins", () => "server-admins"]
] as const;

export const Navbar = () => {
  const { user } = useUser();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const { subscription } = useSubscription();
  const { currentOrg, isSubOrganization } = useOrganization();
  const { permission } = useOrgPermission();
  const { config: serverConfig } = useServerConfig();
  const switchToNewUi = useSwitchToNewUi("account-menu");
  const switchToNewUiFromTopBar = useSwitchToNewUi("top-bar");
  const { isExposed: isV4SwitchExposed } = useV4Rollout();

  const [showAdminsModal, setShowAdminsModal] = useState(false);
  const [showSubOrgForm, setShowSubOrgForm] = useState(false);

  const subOrgQuery = subOrganizationsQuery.list({ isAccessible: true });
  const { data: subOrganizations = [] } = useQuery({
    ...subOrgQuery,
    enabled: Boolean(subscription.subOrganization),
    select: (data) => data.organizations
  });

  const canCreateSubOrg =
    !isSubOrganization &&
    permission.can(OrgPermissionSubOrgActions.Create, OrgPermissionSubjects.SubOrganization);
  const showSubOrgs =
    Boolean(subscription.subOrganization) && (subOrganizations.length > 0 || canCreateSubOrg);

  const { data: orgs } = useGetOrganizations();
  const navigate = useNavigate();
  const [requiredMfaMethod, setRequiredMfaMethod] = useState(MfaMethod.EMAIL);
  const [mfaSuccessCallback, setMfaSuccessCallback] = useState<() => void>(() => {});
  const [shouldShowMfa, toggleShowMfa] = useToggle(false);
  const queryClient = useQueryClient();
  const [isOrgSelectOpen, setIsOrgSelectOpen] = useState(false);

  const location = useLocation();
  const activeProduct = useActiveProduct();

  const rootOrg = isSubOrganization
    ? orgs?.find((org) => org.id === currentOrg.rootOrgId) || currentOrg
    : currentOrg;

  const otherOrgs = orgs?.filter((org) => org.id !== rootOrg.id) ?? [];

  const handleOrgSelection = async ({
    organizationId,
    navigateTo,
    isSubOrganization: targetIsSubOrganization = false
  }: {
    organizationId?: string;
    navigateTo?: string;
    isSubOrganization?: boolean;
  }) => {
    if (!organizationId) return;

    if (organizationId === currentOrg.id) return;

    const { token, isMfaEnabled, mfaMethod } = await selectOrganization({ organizationId });

    if (isMfaEnabled) {
      SecurityClient.setMfaToken(token);
      if (mfaMethod) {
        setRequiredMfaMethod(mfaMethod);
      }
      toggleShowMfa.on();
      setMfaSuccessCallback(() => async () => {
        await handleOrgSelection({
          organizationId,
          navigateTo,
          isSubOrganization: targetIsSubOrganization
        });
      });
      return;
    }

    SecurityClient.setToken(token);
    await queryClient.fetchQuery({
      queryKey: authKeys.getAuthToken,
      queryFn: fetchAuthToken,
      staleTime: 0
    });

    await navigateUserToOrg({
      navigate,
      organizationId,
      navigateTo,
      switchFrom: location,
      isSubOrganization: targetIsSubOrganization
    });
  };

  const handleNavigateToAdminConsole = async () => {
    const navigateToAdminConsole = () => {
      navigate({
        to: "/admin"
      });
    };

    if (isSubOrganization) {
      await handleOrgSelection({ organizationId: rootOrg.id, navigateTo: "/admin" });
    } else {
      navigateToAdminConsole();
    }
  };

  const logout = useLogoutUser();
  const logOutUser = async () => {
    try {
      await logout.mutateAsync();
      navigate({ to: "/login" });
    } catch (error) {
      console.error(error);
    }
  };

  const handleCopyToken = async () => {
    try {
      await copyToClipboard(getAuthToken());
      createNotification({
        type: "success",
        text: "已将当前登录会话令牌复制到剪贴板"
      });
    } catch (error) {
      console.log(error);
      createNotification({ type: "error", text: "复制用户令牌到剪贴板失败" });
    }
  };

  if (shouldShowMfa) {
    return (
      <Mfa
        email={user.email as string}
        method={requiredMfaMethod}
        successCallback={mfaSuccessCallback}
        closeMfa={() => toggleShowMfa.off()}
      />
    );
  }

  const isServerAdminPanel = location.pathname.startsWith("/admin");

  const isProjectScope = Boolean(activeProduct);

  const handleOrgNav = async (org: Organization) => {
    if (currentOrg?.id === org.id) return;

    if (org.authEnforced) {
      // org has an org-level auth method enabled (e.g. SAML)
      // -> logout + redirect to SAML SSO

      await logout.mutateAsync();
      if (org.orgAuthMethod === AuthMethod.OIDC) {
        // orgSlug, not domain: the domain param is a verified email-domain lookup and 403s on a slug
        window.open(`/api/v1/sso/oidc/login?orgSlug=${org.slug}`);
      } else if (org.orgAuthMethod === AuthMethod.LDAP) {
        window.open(`/login/ldap?organizationSlug=${encodeURIComponent(org.slug)}`);
      } else {
        window.open(`/api/v1/sso/redirect/saml2/organizations/${org.slug}`);
      }
      window.close();
      return;
    }

    if (org.googleSsoAuthEnforced) {
      await logout.mutateAsync();
      window.open(`/api/v1/sso/redirect/google?org_slug=${org.slug}`);
      window.close();
      return;
    }

    handleOrgSelection({ organizationId: org?.id });
  };

  return (
    <div
      className={twMerge(
        "z-10 flex min-h-12 items-center border-b border-border-soft bg-gradient-to-br to-transparent in-data-[theme=light]:bg-none",
        isServerAdminPanel && "from-admin/5",
        !isServerAdminPanel && isProjectScope && "from-project/5",
        !isServerAdminPanel && !isProjectScope && isSubOrganization && "from-sub-org/5",
        !isServerAdminPanel && !isProjectScope && !isSubOrganization && "from-org/5"
      )}
    >
      <SidebarTrigger variant="ghost" className="ml-2 lg:hidden" />
      <div className="mr-auto flex h-full min-w-34 items-center">
        {isServerAdminPanel ? (
          <div className="flex h-full items-center">
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  to="/organizations/$orgId/projects"
                  params={{ orgId: currentOrg.id }}
                  className="flex h-full items-center gap-x-1 border-r border-border-soft pr-4 pl-2 text-muted transition-colors hover:text-foreground"
                >
                  <ChevronLeft className="size-4" />
                  <OrgIcon className="size-3.5" />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="bottom">返回组织</TooltipContent>
            </Tooltip>
            <Link
              to="/admin"
              className="group flex cursor-pointer items-center gap-2 pl-4 text-sm text-foreground-inverse transition-all duration-100"
            >
              <InstanceIcon className="size-3.5 text-admin" />
              <div className="whitespace-nowrap">服务器控制台</div>
            </Link>
          </div>
        ) : (
          <>
            <NavbarBlock
              className={twMerge(
                "overflow-hidden transition-all duration-300 ease-in-out",
                isProjectScope ? "max-w-52" : "max-w-96"
              )}
            >
              <NavbarSwitcher open={isOrgSelectOpen} onOpenChange={setIsOrgSelectOpen}>
                <div className="group flex min-w-0 cursor-pointer items-center gap-2 overflow-hidden text-sm text-foreground transition-all duration-100">
                  <Link
                    to="/organizations/$orgId/projects"
                    params={{ orgId: currentOrg.id }}
                    className="flex cursor-pointer items-center gap-x-2 truncate whitespace-nowrap"
                  >
                    {isSubOrganization ? (
                      <SubOrgIcon
                        className={twMerge(
                          "size-[14px] shrink-0",
                          !isProjectScope ? "text-sub-org" : "text-muted"
                        )}
                      />
                    ) : (
                      <OrgIcon
                        className={twMerge(
                          "size-[14px] shrink-0",
                          !isProjectScope ? "text-org" : "text-muted"
                        )}
                      />
                    )}

                    <span className="truncate">
                      {isSubOrganization ? currentOrg?.name : rootOrg?.name}
                    </span>
                    {!isProjectScope && (
                      <Badge
                        variant={isSubOrganization ? "sub-org" : "org"}
                        className="hidden lg:inline-flex"
                      >
                        {isSubOrganization ? "Sub" : "组织"}
                      </Badge>
                    )}
                  </Link>
                </div>
                <NavbarSwitcherTrigger aria-label="switch-org" />
                <NavbarSwitcherContent className="w-96">
                  <Command>
                    <CommandInput
                      aria-label="搜索组织"
                      placeholder="搜索组织..."
                    />
                    <CommandList>
                      <CommandEmpty>未找到任何组织。</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value={rootOrg.id}
                          aria-current={!isSubOrganization}
                          keywords={[rootOrg.name]}
                          onSelect={() => {
                            setIsOrgSelectOpen(false);
                            if (isSubOrganization) {
                              handleOrgSelection({ organizationId: rootOrg.id });
                            } else {
                              navigate({
                                to: "/organizations/$orgId/projects",
                                params: { orgId: rootOrg.id }
                              });
                            }
                          }}
                        >
                          <Check className={!isSubOrganization ? "opacity-100" : "opacity-0"} />
                          <span className="truncate">{rootOrg.name}</span>
                        </CommandItem>
                      </CommandGroup>
                      {/* Sub-Organizations */}
                      {showSubOrgs && (
                        <>
                          <CommandGroup
                            className="mb-3 ml-4.5 border-l border-border pt-0 pl-3 [&_[cmdk-group-heading]]:pt-0"
                            heading={
                              <div className="flex items-center justify-between">
                                <span>子组织</span>
                                <OrgPermissionCan
                                  I={OrgPermissionSubOrgActions.Edit}
                                  a={OrgPermissionSubjects.SubOrganization}
                                >
                                  {(isAllowed) =>
                                    isAllowed ? (
                                      <Tooltip>
                                        <TooltipTrigger asChild>
                                          <IconButton
                                            asChild
                                            variant="ghost-muted"
                                            size="xs"
                                            className="-mr-1 size-5"
                                          >
                                            <Link
                                              to="/organizations/$orgId/settings"
                                              params={{ orgId: rootOrg.id }}
                                              search={{ selectedTab: "tab-sub-organizations" }}
                                              aria-label="子组织设置"
                                              onClick={() => setIsOrgSelectOpen(false)}
                                            >
                                              <Settings className="size-3.5!" />
                                            </Link>
                                          </IconButton>
                                        </TooltipTrigger>
                                        <TooltipContent>子组织设置</TooltipContent>
                                      </Tooltip>
                                    ) : null
                                  }
                                </OrgPermissionCan>
                              </div>
                            }
                          >
                            {subOrganizations.map((subOrg) => (
                              <CommandItem
                                key={subOrg.id}
                                value={subOrg.id}
                                aria-current={currentOrg?.id === subOrg.id}
                                keywords={[subOrg.name]}
                                onSelect={() => {
                                  setIsOrgSelectOpen(false);
                                  handleOrgSelection({
                                    organizationId: subOrg.id,
                                    isSubOrganization: true
                                  });
                                }}
                              >
                                <Check
                                  className={
                                    currentOrg?.id === subOrg.id ? "opacity-100" : "opacity-0"
                                  }
                                />
                                <span className="truncate">{subOrg.name}</span>
                              </CommandItem>
                            ))}
                            {canCreateSubOrg && (
                              <CommandItem
                                className="text-muted"
                                onSelect={() => {
                                  setIsOrgSelectOpen(false);
                                  setShowSubOrgForm(true);
                                }}
                              >
                                <Plus />
                                <span>新建子组织</span>
                              </CommandItem>
                            )}
                          </CommandGroup>
                          {otherOrgs.length > 0 && <CommandSeparator />}
                        </>
                      )}
                      {/* Other Organizations */}
                      {otherOrgs.length > 0 && (
                        <CommandGroup heading="其他组织">
                          {otherOrgs.map((org) => (
                            <CommandItem
                              key={org.id}
                              value={org.id}
                              keywords={[org.name]}
                              onSelect={() => {
                                setIsOrgSelectOpen(false);
                                handleOrgNav(org);
                              }}
                            >
                              <span className="truncate">{org.name}</span>
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      )}
                    </CommandList>
                    <CommandSeparator />
                    <div className="p-1">
                      <button
                        type="button"
                        className="flex w-full cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-foreground hover:bg-foreground/5"
                        onClick={logOutUser}
                      >
                        <LogOut className="size-4" />
                        <span>退出登录</span>
                      </button>
                    </div>
                  </Command>
                </NavbarSwitcherContent>
              </NavbarSwitcher>
            </NavbarBlock>
            {isProjectScope && (
              <>
                <TypeSelect />
                <ProjectSelect />
                <ApplicationSelect />
              </>
            )}
            <NavbarPageBreadcrumbs />
          </>
        )}
      </div>

      <VersionBadge />
      {isV4SwitchExposed && (
        <Button
          variant="outline"
          size="xs"
          className="mt-px mr-2 hidden md:inline-flex"
          onClick={switchToNewUiFromTopBar}
        >
          切换至新版界面
        </Button>
      )}
      {!location.pathname.startsWith("/admin") && user.superAdmin && (
        <Button variant="outline" size="xs" className="mt-px mr-2" asChild>
          <Link to="/admin" onClick={handleNavigateToAdminConsole}>
            <InstanceIcon />
            <span className="hidden md:inline">服务器控制台</span>
          </Link>
        </Button>
      )}
      {!location.pathname.startsWith("/admin") && !user.superAdmin && (
        <OrgPermissionCan I={OrgPermissionMemberActions.Create} a={OrgPermissionSubjects.Member}>
          {(isAllowed) =>
            isAllowed ? (
              <Button variant="outline" size="sm" className="mr-2" asChild>
                <Link
                  to="/organizations/$orgId/access-management"
                  params={{ orgId: currentOrg.id }}
                  search={{
                    selectedTab: "members",
                    action: "invite-members"
                  }}
                >
                  <UserPlus />
                  <span className="hidden md:inline">邀请用户</span>
                </Link>
              </Button>
            ) : null
          }
        </OrgPermissionCan>
      )}
      <ButtonGroup className="mr-2">
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <IconButton variant="outline" size="sm" aria-label="帮助">
              <CircleHelp />
            </IconButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="bottom">
            {INFISICAL_SUPPORT_OPTIONS.map(([Icon, text, getUrl]) => {
              const url =
                text === "Email Support"
                  ? getUrl({
                      org_id: currentOrg.id,
                      domain: window.location.origin,
                      ...(isSubOrganization && { root_org_id: rootOrg.id })
                    })
                  : getUrl();

              if (url === "server-admins" && isInfisicalCloud()) {
                return null;
              }
              if (url === "server-admins") {
                return (
                  <DropdownMenuItem key="server-admins" onSelect={() => setShowAdminsModal(true)}>
                    <Icon className="size-4" />
                    {text}
                  </DropdownMenuItem>
                );
              }

              return (
                <DropdownMenuItem key={url as string} asChild>
                  <a target="_blank" rel="noopener noreferrer" href={String(url)}>
                    <Icon />
                    {text}
                  </a>
                </DropdownMenuItem>
              );
            })}
            {envConfig.PLATFORM_VERSION && (
              <>
                <DropdownMenuSeparator />
                <div className="flex items-center gap-2 px-3 py-1.5 text-xs text-muted">
                  <Info className="size-3.5" />
                  版本： {envConfig.PLATFORM_VERSION}
                  {serverConfig.latestAvailableVersion && (
                    <a
                      href="https://upgrade.infisical.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-info hover:underline"
                    >
                      (v{serverConfig.latestAvailableVersion} 可用）
                    </a>
                  )}
                </div>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <AnnouncementNavButton />
        <NotificationDropdown />
        <Tooltip>
          <TooltipTrigger asChild>
            <IconButton
              variant="outline"
              size="sm"
              className="hidden sm:inline-flex"
              aria-label={`切换到 ${resolvedTheme === "dark" ? "light" : "dark"} 主题`}
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark", "navbar-toggle")}
            >
              {resolvedTheme === "dark" ? <Sun /> : <Moon />}
            </IconButton>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            切换至 {resolvedTheme === "dark" ? "浅色" : "深色"} 主题
          </TooltipContent>
        </Tooltip>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <IconButton variant="outline" size="sm" aria-label="用户菜单">
              <User />
            </IconButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            side="bottom"
            align="end"
            className="[&_[data-slot=dropdown-menu-item]]:h-9 [&_[data-slot=dropdown-menu-radio-item]]:h-9"
          >
            <div className="cursor-default px-3 py-2">
              <div className="text-sm font-medium capitalize">
                {user?.firstName} {user?.lastName}
              </div>
              <div className="text-muted-foreground text-xs">{user.email}</div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/personal-settings">
                <Settings className="size-4" />
                个人设置
              </Link>
            </DropdownMenuItem>
            <OrgPermissionCan
              I={OrgPermissionMemberActions.Create}
              a={OrgPermissionSubjects.Member}
            >
              {(isAllowed) =>
                isAllowed ? (
                  <DropdownMenuItem asChild>
                    <Link
                      to="/organizations/$orgId/access-management"
                      params={{ orgId: currentOrg.id }}
                      search={{
                        selectedTab: "members",
                        action: "invite-members"
                      }}
                    >
                      <UserPlus />
                      邀请用户
                    </Link>
                  </DropdownMenuItem>
                ) : null
              }
            </OrgPermissionCan>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>主题</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={theme}
              onValueChange={(value) => setTheme(value as Theme, "profile-menu")}
            >
              <DropdownMenuRadioItem value="system" className="gap-2">
                <Monitor className="size-4" />
                SYSTEM
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="dark" className="gap-2">
                <Moon className="size-4" />
                深色
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="light" className="gap-2">
                <Sun className="size-4" />
                浅色
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <a
                href="https://infisical.com/docs/documentation/getting-started/introduction"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Book />
                文档
                <ExternalLink className="ml-auto size-3.5 opacity-50" />
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href="https://community.infisical.com" target="_blank" rel="noopener noreferrer">
                <MessagesSquare />
                加入社区
                <ExternalLink className="ml-auto size-3.5 opacity-50" />
              </a>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={switchToNewUi}>
              <ArrowLeftRight />
              切换至新版界面
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={handleCopyToken}>
              <Clipboard />
              复制令牌
              <Tooltip>
                <TooltipTrigger>
                  <Info className="size-3.5 opacity-50" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  此令牌已关联到您当前的登录会话，仅可访问您当前登录的组织内的资源。
                </TooltipContent>
              </Tooltip>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={logOutUser}>
              <LogOut />
              退出登录
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </ButtonGroup>

      <NewSubOrganizationModal
        isOpen={showSubOrgForm}
        onOpenChange={setShowSubOrgForm}
        onCreated={({ id }) => handleOrgSelection({ organizationId: id, isSubOrganization: true })}
      />
      <Dialog open={showAdminsModal} onOpenChange={setShowAdminsModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>服务器管理员</DialogTitle>
            <DialogDescription>查看所有服务器管理员</DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col overflow-visible">
            <ServerAdminsPanel />
          </DialogBody>
        </DialogContent>
      </Dialog>
    </div>
  );
};
