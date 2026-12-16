import type { ComponentType, ReactNode } from "react";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@infisical/cipher/ui/empty";
import { Stack } from "@infisical/cipher/ui/layout";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { TooltipProvider } from "@infisical/cipher/ui/tooltip";

import { PageTitle } from "@app/components/PageTitle";

export type ProjectSettingsTab = {
  key: string;
  name: string;
  description?: string;
  hidden?: boolean;
  Body?: ComponentType;
};

export const ProjectSettingsLayout = ({
  tabs,
  selectedTab,
  generalHref,
  actions
}: {
  tabs: readonly ProjectSettingsTab[];
  selectedTab?: string;
  generalHref: string;
  actions?: ReactNode;
}) => {
  const visible = tabs.filter((tab) => !tab.hidden);
  const active = visible.find((tab) => tab.key === selectedTab) ?? visible[0];
  return (
    <TooltipProvider>
      <PageTitle title={visible.length > 1 ? `${active.name} - 设置` : "设置"} />
      <Stack gap={24}>
        <PageHeader title={active.name} description={active.description} actions={actions} />
        {active.Body ? (
          <active.Body />
        ) : (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>此设置标签页尚未迁移至 v4</EmptyTitle>
              <EmptyDescription>
                <a href={generalHref}>前往常规设置</a>
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </Stack>
    </TooltipProvider>
  );
};
