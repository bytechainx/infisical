import { useState } from "react";
import { Link, useLocation, useMatchRoute, useNavigate, useSearch } from "@tanstack/react-router";
import {
  Building,
  ChevronLeft,
  ChevronRight,
  Cog,
  Database,
  HardDrive,
  Key,
  Lock,
  Mail,
  Plug,
  Shield,
  ShieldCheck,
  User
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger
} from "@app/components/v3/generic/Sidebar";
import { useOrganization } from "@app/context";

type AdminSubmenuItem = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  tab: string;
};

type AdminSubmenu = {
  title: string;
  link: string;
  defaultTab: string;
  items: AdminSubmenuItem[];
};

const RESOURCE_OVERVIEW_SUBMENU: AdminSubmenu = {
  title: "资源概览",
  link: "/admin/resources/overview",
  defaultTab: "organizations",
  items: [
    { label: "组织", icon: Building, tab: "organizations" },
    { label: "用户", icon: User, tab: "users" },
    { label: "机器身份", icon: HardDrive, tab: "identities" },
    { label: "邮箱域名", icon: Mail, tab: "emailDomains" }
  ]
};

type AdminNavItem = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  link: string;
  submenu?: AdminSubmenu;
};

const adminNavItems: AdminNavItem[] = [
  { label: "常规", icon: Cog, link: "/admin/" },
  {
    label: "资源概览",
    icon: Building,
    link: "/admin/resources/overview",
    submenu: RESOURCE_OVERVIEW_SUBMENU
  },
  { label: "访问控制", icon: Shield, link: "/admin/access-management" },
  { label: "加密", icon: Lock, link: "/admin/encryption" },
  { label: "认证", icon: ShieldCheck, link: "/admin/authentication" },
  { label: "集成", icon: Plug, link: "/admin/integrations" },
  { label: "缓存", icon: Database, link: "/admin/caching" },
  { label: "环境变量", icon: Key, link: "/admin/environment" }
];

const AdminSubmenuView = ({ submenu, onBack }: { submenu: AdminSubmenu; onBack: () => void }) => {
  const { pathname } = useLocation();
  const searchParams = useSearch({ strict: false }) as Record<string, string>;
  const isOnPage = pathname.startsWith(submenu.link);
  const currentTab = searchParams?.selectedTab;

  return (
    <SidebarGroup>
      <SidebarGroupLabel asChild>
        <button
          className="cursor-pointer hover:bg-foreground/[0.025]"
          type="button"
          onClick={onBack}
        >
          <ChevronLeft />
          <span>{submenu.title}</span>
        </button>
      </SidebarGroupLabel>
      <SidebarMenu>
        {submenu.items.map((sub) => {
          const isActive =
            isOnPage && (currentTab === sub.tab || (!currentTab && sub.tab === submenu.defaultTab));

          return (
            <SidebarMenuItem key={sub.label}>
              <SidebarMenuButton
                size="lg"
                asChild
                closeOnMobile
                isActive={isActive}
                tooltip={sub.label}
              >
                <Link to={submenu.link} search={{ selectedTab: sub.tab }}>
                  <sub.icon className="size-4" />
                  <span>{sub.label}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
};

const AdminNav = ({ onSubmenuOpen }: { onSubmenuOpen: (submenu: AdminSubmenu) => void }) => {
  const matchRoute = useMatchRoute();

  return (
    <SidebarMenu>
      {adminNavItems.map((item) => {
        const isActive = Boolean(matchRoute({ to: item.link, fuzzy: false }));

        if (item.submenu) {
          return (
            <SidebarMenuItem key={item.link}>
              <SidebarMenuButton
                size="lg"
                isActive={isActive}
                tooltip={item.label}
                onClick={() => onSubmenuOpen(item.submenu!)}
              >
                <item.icon className="size-4" />
                <span>{item.label}</span>
                <ChevronRight className="ml-auto size-4 !text-foreground opacity-50" />
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        }

        return (
          <SidebarMenuItem key={item.link}>
            <SidebarMenuButton
              asChild
              closeOnMobile
              isActive={isActive}
              size="lg"
              tooltip={item.label}
            >
              <Link to={item.link}>
                <item.icon className="size-4" />
                <span>{item.label}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
};

export const AdminSidebar = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { currentOrg } = useOrganization();

  const isOnResources = pathname.startsWith("/admin/resources");

  const [activeSubmenu, setActiveSubmenu] = useState<AdminSubmenu | null>(
    isOnResources ? RESOURCE_OVERVIEW_SUBMENU : null
  );

  const handleSubmenuOpen = (submenu: AdminSubmenu) => {
    setActiveSubmenu(submenu);
    navigate({
      to: submenu.link,
      search: { selectedTab: submenu.defaultTab }
    });
  };

  return (
    <Sidebar scope="admin" collapsible="none" side="left">
      <SidebarContent>
        <AnimatePresence mode="wait" initial={false}>
          {activeSubmenu ? (
            <motion.div
              key="submenu"
              initial={{ x: 30, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 30, opacity: 0 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
            >
              <AdminSubmenuView submenu={activeSubmenu} onBack={() => setActiveSubmenu(null)} />
            </motion.div>
          ) : (
            <motion.div
              key="main"
              initial={{ x: -30, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -30, opacity: 0 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
            >
              <SidebarGroup>
                <SidebarGroupLabel asChild>
                  <Link
                    to="/organizations/$orgId/projects"
                    params={{ orgId: currentOrg.id }}
                    className="cursor-pointer hover:bg-foreground/[0.025]"
                  >
                    <ChevronLeft />
                    <span>组织</span>
                  </Link>
                </SidebarGroupLabel>
                <AdminNav onSubmenuOpen={handleSubmenuOpen} />
              </SidebarGroup>
            </motion.div>
          )}
        </AnimatePresence>
      </SidebarContent>
      <SidebarFooter className="border-t border-border-soft p-2">
        <SidebarTrigger variant="ghost" className="w-full" />
      </SidebarFooter>
    </Sidebar>
  );
};
