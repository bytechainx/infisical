import { type ReactNode, useMemo, useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@infisical/cipher/ui/accordion";
import { Badge } from "@infisical/cipher/ui/badge";
import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Inline, InlineGrow } from "@infisical/cipher/ui/layout";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { Text } from "@infisical/cipher/ui/text";
import { useNavigate } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";

import {
  OrgPermissionSecretsManagementInsightsActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import type {
  TOrgDuplicatedSecretEntry,
  TOrgDuplicatedSecretGroup
} from "@app/hooks/api/secretInsights/types";
import { useCollapsedRows } from "@app/hooks/useCollapsedRows";

import { useOrgId, useOrgPermission } from "../../../access/permissions";
import { AccessRestricted, orgPermission } from "../../../access/ui";
import { ValueTrackingPrompt } from "../../../components/secret-value-search/value-tracking-prompt";
import { ShowMoreFooter } from "../../../components/show-more-footer";
import { showingStatus } from "../../../components/showing-status";
import { useV4Adapter } from "../../../data/adapters";
import { v4Path } from "../../../links";

const FEATURE = "duplicate secret detection";
const overview = v4Path("/organizations/$orgId/projects/secret-management/$projectId/overview");

type Entry = TOrgDuplicatedSecretEntry & { id: string };

const counted = (count: number, noun: string) => `${count} ${count === 1 ? noun : `${noun}s`}`;

const columns: DataTableColumn<Entry>[] = [
  {
    id: "project",
    header: "项目",
    width: 200,
    text: (entry) => entry.projectName,
    render: (entry) => entry.projectName
  },
  {
    id: "key",
    header: "密钥",
    primary: true,
    mono: true,
    grow: true,
    minWidth: 240,
    text: (entry) => entry.key,
    render: (entry) => entry.key
  },
  {
    id: "environment",
    header: "环境",
    width: 160,
    stack: "meta",
    text: (entry) => entry.environment.name,
    render: (entry) => entry.environment.name
  },
  {
    id: "path",
    header: "路径",
    mono: true,
    minWidth: 160,
    maxWidth: 320,
    text: (entry) => entry.secretPath,
    render: (entry) => entry.secretPath
  }
];

const Frame = ({ children, footer }: { children: ReactNode; footer?: ReactNode }) => (
  <Card
    variant="framed"
    title="重复的密钥"
    hint="Secrets that share the same value, across every project in the organization."
    footer={footer}
    footerPlacement="frame"
  >
    {children}
  </Card>
);

const DuplicateGroups = ({ groups }: { groups: TOrgDuplicatedSecretGroup[] }) => {
  const orgId = useOrgId();
  const navigate = useNavigate();
  const { data: memberProjects } = useV4Adapter("projects").useUserProjects();
  const memberProjectIds = useMemo(
    () => new Set(memberProjects?.map((project) => project.id)),
    [memberProjects]
  );

  const [open, setOpen] = useState<string[]>([]);
  const items = useMemo(
    () =>
      groups.map((group, groupIndex) => ({
        group,
        groupIndex,
        value: `group-${groupIndex}`
      })),
    [groups]
  );
  const {
    rows: shown,
    paged,
    canShowMore,
    canShowFewer,
    showMore,
    showFewer
  } = useCollapsedRows(items, { isKept: (item) => open.includes(item.value) });

  return (
    <Frame
      footer={
        paged ? (
          <ShowMoreFooter
            status={showingStatus(shown.length, items.length, "duplicate groups")}
            onShowMore={canShowMore ? showMore : undefined}
            onShowFewer={canShowFewer ? showFewer : undefined}
          />
        ) : undefined
      }
    >
      <Accordion type="multiple" value={open} onValueChange={setOpen}>
        {shown.map(({ group, groupIndex, value }) => {
          const isCrossProject = group.projectCount > 1;
          const rows = group.secrets.map((entry, index) => ({
            ...entry,
            id: `${entry.projectId}-${entry.key}-${entry.environment.slug}-${entry.secretPath}-${index}`
          }));
          return (
            <AccordionItem key={value} value={value}>
              <AccordionTrigger>
                <Inline gap={12} wrap={false}>
                  <InlineGrow>
                    <Text>{`有 ${group.secrets.length} 个密钥的值完全相同`}</Text>
                  </InlineGrow>
                  <Badge tone="soft">
                    {isCrossProject
                      ? `${counted(group.projectCount, "project")}, ${counted(group.locationCount, "location")}`
                      : counted(group.locationCount, "location")}
                  </Badge>
                </Inline>
              </AccordionTrigger>
              <AccordionContent>
                <DataTable
                  label={`共享值组 ${groupIndex + 1} 的密钥`}
                  rows={rows}
                  columns={columns}
                  stackBelow={640}
                  getRowId={(entry) => entry.id}
                  rowLabel={(entry) => entry.key}
                  rowActions={{
                    inline: [
                      {
                        label: "前往密钥",
                        icon: ArrowRightIcon,
                        disabledReason: (entry) =>
                          memberProjectIds.has(entry.projectId)
                            ? undefined
                            : "You don't have access to this project",
                        onSelect: (entry) =>
                          navigate({
                            to: overview,
                            params: { orgId, projectId: entry.projectId },
                            search: {
                              secretPath: entry.secretPath,
                              environments: [entry.environment.slug],
                              search: entry.key
                            }
                          })
                      }
                    ]
                  }}
                />
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </Frame>
  );
};

const DuplicatedSecretsBody = ({ orgId }: { orgId: string }) => {
  const insights = useV4Adapter("secretInsights");
  const { data: status, isPending: isStatusPending } = insights.useOrgValueTrackingStatus(orgId);
  const isTrackingOn = status?.status === "completed";
  const { data, isPending, error } = insights.useOrgDuplication(orgId, {
    enabled: isTrackingOn
  });

  if (isStatusPending)
    return (
      <Frame>
        <Skeleton height={200} />
      </Frame>
    );
  if (!isTrackingOn)
    return (
      <Frame>
        <ValueTrackingPrompt
          orgId={orgId}
          status={status}
          feature={FEATURE}
          title="重复检测已关闭"
          description="查找在整个组织中共享同一值的密钥。"
        />
      </Frame>
    );
  if (isPending)
    return (
      <Frame>
        <Skeleton height={280} />
      </Frame>
    );
  if (error)
    return (
      <Frame>
        <EmptyState
          size="sm"
          icon="alert"
          title="未能加载重复的密钥"
          description="请重新加载页面并重试。"
        />
      </Frame>
    );
  if (!data?.groups.length)
    return (
      <Frame>
        <EmptyState size="sm" icon="check-c" title="未找到重复密钥" />
      </Frame>
    );
  return <DuplicateGroups groups={data.groups} />;
};

export const DuplicatedSecretsCard = () => {
  const orgId = useOrgId();
  const { permission } = useOrgPermission();
  const canSearchAllValues = permission.can(
    OrgPermissionSecretsManagementInsightsActions.SearchAllSecretValues,
    OrgPermissionSubjects.SecretsManagementInsights
  );

  if (canSearchAllValues) return <DuplicatedSecretsBody orgId={orgId} />;
  return (
    <Frame>
      <AccessRestricted
        missing={[
          orgPermission(
            OrgPermissionSecretsManagementInsightsActions.SearchAllSecretValues,
            OrgPermissionSubjects.SecretsManagementInsights
          )
        ]}
      />
    </Frame>
  );
};
