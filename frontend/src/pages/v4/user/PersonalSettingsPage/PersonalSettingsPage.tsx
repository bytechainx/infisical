import { Stack } from "@infisical/cipher/ui/layout";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Tabs } from "@infisical/cipher/ui/tabs";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { useNavigate, useSearch } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";

import { v4Path } from "../../links";
import { AuthenticationTab } from "./AuthenticationTab";
import { GeneralTab } from "./GeneralTab";

type Tab = "general" | "authentication";

const tabs: { value: Tab; label: string }[] = [
  { value: "general", label: "常规" },
  { value: "authentication", label: "认证" }
];

export const PersonalSettingsPage = () => {
  const navigate = useNavigate();
  const search = useSearch({ from: "/v4/personal-settings" });

  return (
    <TooltipProvider>
      <PageTitle title="个人设置" />
      <Stack gap={24}>
        <PageHeader
          title="个人设置"
          tabs={
            <Tabs
              label="个人设置板块"
              value={search.selectedTab}
              onValueChange={(next) =>
                navigate({
                  to: v4Path("/personal-settings"),
                  search: { ...search, selectedTab: next as Tab }
                })
              }
              tabs={tabs.map((tab) => ({ ...tab, content: null }))}
            />
          }
        />
        {search.selectedTab === "general" && <GeneralTab />}
        {search.selectedTab === "authentication" && <AuthenticationTab />}
      </Stack>
    </TooltipProvider>
  );
};
