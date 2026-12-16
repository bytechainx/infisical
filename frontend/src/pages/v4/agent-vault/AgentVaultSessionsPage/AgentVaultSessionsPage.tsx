import { useEffect, useState } from "react";
import {
  FilterBar,
  type FilterBarField,
  type FilterBarFilter
} from "@infisical/cipher/patterns/filter-bar";
import { Alert } from "@infisical/cipher/ui/alert";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRowActions
} from "@infisical/cipher/ui/data-table";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { DropdownMenuItem, DropdownMenuSeparator } from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@infisical/cipher/ui/hover-card";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { List, ListRow } from "@infisical/cipher/ui/list";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { Pagination } from "@infisical/cipher/ui/pagination";
import { RowButton } from "@infisical/cipher/ui/row-link";
import { Meta, SmallText, StatusText } from "@infisical/cipher/ui/text";
import { ToggleGroup, ToggleGroupItem } from "@infisical/cipher/ui/toggle-group";
import { Tooltip, TooltipProvider } from "@infisical/cipher/ui/tooltip";
import { Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { format } from "date-fns";

import { hostPatternOf } from "@app/components/agent-vault/service-sheet/serviceSchema";
import { PageTitle } from "@app/components/PageTitle";
import {
  ProjectPermissionActions,
  ProjectPermissionAgentVaultSessionActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { isSelfReportedMcpApp, mcpAppLabel } from "@app/helpers/agentVaultMcpApps";
import { canManageAgentVaultServices } from "@app/helpers/agentVaultPermissions";
import { allResourcesSearch } from "@app/helpers/agentVaultResourceView";
import {
  getUserTablePreference,
  PreferenceKey,
  setUserTablePreference
} from "@app/helpers/userTablePreferences";
import {
  AgentVaultMemberType,
  AgentVaultSessionScope,
  AgentVaultSessionStatus
} from "@app/hooks/api/agentVault/enums";
import type {
  TAgentVaultSession,
  TAgentVaultSessionInlineService,
  TAgentVaultSessionService,
  TAgentVaultSessionSkill
} from "@app/hooks/api/agentVault/types";
import { useAgentVaultCreateIntent } from "@app/hooks/useAgentVaultCreateIntent";
import { useDebounce } from "@app/hooks/useDebounce";

import { useProjectPermission } from "../../access/permissions";
import { AccessRestricted } from "../../access/ui";
import { NoExpiry } from "../../components/no-expiry";
import { usePageSize } from "../../components/use-page-size";
import { useV4Adapter } from "../../data/adapters";
import { v4Path } from "../../links";
import { AgentVaultIntro } from "../intro";
import { McpAppMedia, SelfReportedBadge } from "../resources/mcp-app";
import { ServiceIcon } from "../resources/shared";
import { AppSessionAccess, AppSessionExpiry } from "./app-session";
import {
  CreateSessionButton,
  CreateSessionSheet,
  useCanStartSession
} from "./create-session-sheet";
import { RevokeSessionDialog } from "./revoke-session-dialog";
import { SessionDetailsSheet } from "./session-details-sheet";
import { SessionLogAlerts } from "./session-log-alerts";
import {
  actorName as displayName,
  AGENT_VAULT_DOCS,
  appOf,
  canEditSession,
  describeActor,
  formatSessionExpiry,
  formatTimestamp,
  inlineServiceHookText,
  inlineServicesLabel,
  inlineServiceTarget,
  inlineSkillsLabel,
  isSameSessionMetadata,
  metadataRowsToRecord,
  SESSION_METADATA_MAX_KEYS,
  SESSION_STATUS as STATUS,
  sessionInlineServices,
  sessionInlineSkills,
  sessionMetadataErrors,
  sessionNamedServices,
  sessionNamedSkills,
  useCanActOnSession
} from "./sessions";

const METADATA_FIELD = "metadata";

const FILTER_FIELDS: FilterBarField[] = [
  {
    key: "status",
    label: "状态",
    type: "multi-select",
    options: Object.values(AgentVaultSessionStatus).map((status) => ({
      value: status,
      label: STATUS[status].label
    }))
  },
  { key: METADATA_FIELD, label: "元数据", type: "key-value", max: SESSION_METADATA_MAX_KEYS }
];

const parseMetadataFilter = (filters: FilterBarFilter[]) => {
  const values = filters.find((filter) => filter.field === METADATA_FIELD)?.values ?? [];
  if (!values.length) return { metadataFilter: undefined, metadataFilterError: undefined };
  const rows = Array.from({ length: values.length / 2 }, (_, index) => ({
    key: values[index * 2],
    value: values[index * 2 + 1]
  }));
  const errors = sessionMetadataErrors(rows);
  const error =
    errors && (errors.rows.map((row) => row.key ?? row.value).find(Boolean) ?? errors.list);
  if (error) return { metadataFilter: undefined, metadataFilterError: error };
  return { metadataFilter: metadataRowsToRecord(rows), metadataFilterError: undefined };
};

const useAppliedMetadataFilter = (filters: FilterBarFilter[]) => {
  const { metadataFilter: typed, metadataFilterError } = parseMetadataFilter(filters);
  const [metadataFilter, setMetadataFilter] = useState(typed);
  if (!metadataFilterError && !isSameSessionMetadata(typed ?? {}, metadataFilter ?? {}))
    setMetadataFilter(typed);
  return { metadataFilter, metadataFilterError };
};

const route = v4Path("/organizations/$orgId/projects/agent-vault/$projectId/sessions");
const TABLE = "agentVaultSessionsTable";

const identityMedia = (session: TAgentVaultSession) => {
  const app = appOf(session);
  if (app) return <McpAppMedia app={app} />;
  return (
    <Icon name={session.actor.type === AgentVaultMemberType.MachineIdentity ? "machine" : "user"} />
  );
};

const identityName = (session: TAgentVaultSession) => {
  const app = appOf(session);
  if (app) return <span title={mcpAppLabel(app)}>{app.name}</span>;
  return (
    <Tooltip content={describeActor(session.actor)}>
      <span>{displayName(session.actor)}</span>
    </Tooltip>
  );
};

const identityBadges = (session: TAgentVaultSession) => {
  const app = appOf(session);
  return app && isSelfReportedMcpApp(app) ? <SelfReportedBadge /> : null;
};

// An app acts for the user who signed it in, so it leads and the user is who it acts for.
const identityBehalf = (session: TAgentVaultSession) => {
  const app = appOf(session);
  if (app) {
    return (
      <Tooltip content={describeActor(session.actor)}>
        {/* The host leads the line so a narrow column never hides what tells a lookalike apart. */}
        <Meta mono={false} tabIndex={0}>
          {isSelfReportedMcpApp(app)
            ? `${app.host}，代表 ${displayName(session.actor)}`
            : `代表 ${displayName(session.actor)}`}
        </Meta>
      </Tooltip>
    );
  }
  if (!session.onBehalfOf) return undefined;
  return (
    <Tooltip content={describeActor(session.onBehalfOf)}>
      <Meta mono={false} tabIndex={0}>
        代表 {displayName(session.onBehalfOf)}
      </Meta>
    </Tooltip>
  );
};

type TAccessItem =
  | { kind: "bundle"; bundle: NonNullable<TAgentVaultSession["accessBundle"]> }
  | { kind: "service"; service: Extract<TAgentVaultSessionService, { isInline: false }> }
  | { kind: "inline"; services: TAgentVaultSessionInlineService[] }
  | { kind: "skill"; skill: TAgentVaultSessionSkill }
  | { kind: "inline-skills"; skills: TAgentVaultSessionSkill[] };

const ACCESS_ITEMS_SHOWN = 2;

const toAccessItems = (session: TAgentVaultSession): TAccessItem[] => {
  const inline = sessionInlineServices(session);
  const inlineSkills = sessionInlineSkills(session);
  return [
    ...(session.accessBundle ? [{ kind: "bundle" as const, bundle: session.accessBundle }] : []),
    ...sessionNamedServices(session).map((service) => ({ kind: "service" as const, service })),
    ...(inline.length ? [{ kind: "inline" as const, services: inline }] : []),
    ...sessionNamedSkills(session).map((skill) => ({ kind: "skill" as const, skill })),
    ...(inlineSkills.length ? [{ kind: "inline-skills" as const, skills: inlineSkills }] : [])
  ];
};

const accessItemKey = (item: TAccessItem) => {
  if (item.kind === "bundle") return `bundle:${item.bundle.id ?? item.bundle.name}`;
  if (item.kind === "service") return `service:${item.service.id}`;
  if (item.kind === "skill") return `skill:${item.skill.id}`;
  return item.kind;
};

const accessItemLabel = (item: TAccessItem) => {
  if (item.kind === "bundle") return item.bundle.name;
  if (item.kind === "service") return item.service.name;
  if (item.kind === "skill") return item.skill.name;
  if (item.kind === "inline-skills") return inlineSkillsLabel(item.skills.length);
  return inlineServicesLabel(item.services.length);
};

const InlineAccessHoverCard = ({
  label,
  rows,
  children
}: {
  label: string;
  rows: { id: string; name: string; detail?: string; media: React.ReactNode }[];
  children: React.ReactNode;
}) => (
  <HoverCard openDelay={150} closeDelay={100}>
    <HoverCardTrigger asChild>{children}</HoverCardTrigger>
    <HoverCardContent align="start">
      <Stack gap={8}>
        <SmallText muted>在创建会话时随会话一起发送。</SmallText>
        <List label={label} variant="bare" size="sm">
          {rows.map((row) => (
            <ListRow
              key={row.id}
              value={row.id}
              label={row.name}
              title={row.name}
              description={row.detail}
              media={row.media}
            />
          ))}
        </List>
      </Stack>
    </HoverCardContent>
  </HoverCard>
);

const AccessBadge = ({
  item,
  orgId,
  projectId
}: {
  item: TAccessItem;
  orgId: string;
  projectId: string;
}) => {
  if (item.kind === "bundle" && item.bundle.id)
    return (
      <Badge tone="outline" asChild style={{ minWidth: 0 }} title={item.bundle.name}>
        <Link
          to={v4Path(
            "/organizations/$orgId/projects/agent-vault/$projectId/access-bundles/$accessBundleId"
          )}
          params={{ orgId, projectId, accessBundleId: item.bundle.id }}
          search={allResourcesSearch}
        >
          <Icon name="package" className="shrink-0" />
          <span className="truncate">{item.bundle.name}</span>
        </Link>
      </Badge>
    );
  if (item.kind === "bundle")
    return (
      <Badge reason={`${item.bundle.name} (deleted)`} tone="soft" style={{ minWidth: 0 }}>
        <Icon name="package" className="shrink-0" />
        <span className="truncate">{item.bundle.name}</span>
      </Badge>
    );
  if (item.kind === "service")
    return (
      <Tooltip content={item.service.description ?? "此会话所指定的项目服务"}>
        <Badge tone="outline" tabIndex={0} style={{ minWidth: 0 }}>
          <Icon name="proxy" className="shrink-0" />
          <span className="truncate">{item.service.name}</span>
        </Badge>
      </Tooltip>
    );
  if (item.kind === "skill")
    return (
      <Tooltip content={item.skill.description}>
        <Badge tone="outline" tabIndex={0} style={{ minWidth: 0 }}>
          <Icon name="book" className="shrink-0" />
          <span className="truncate">{item.skill.name}</span>
        </Badge>
      </Tooltip>
    );
  if (item.kind === "inline-skills")
    return (
      <InlineAccessHoverCard
        label="内联技能"
        rows={item.skills.map((skill) => ({
          id: skill.id,
          name: skill.name,
          detail: skill.description,
          media: <Icon name="book" />
        }))}
      >
        <Badge tone="outline" tabIndex={0} style={{ minWidth: 0 }}>
          <Icon name="book" className="shrink-0" />
          <span className="truncate">{accessItemLabel(item)}</span>
        </Badge>
      </InlineAccessHoverCard>
    );
  return (
    <InlineAccessHoverCard
      label="内联服务"
      rows={item.services.map((service) => {
        const target = inlineServiceTarget(service);
        return {
          id: service.id,
          name: service.name,
          detail:
            [target === service.name ? null : target, inlineServiceHookText(service)]
              .filter(Boolean)
              .join(" · ") || undefined,
          media: <ServiceIcon hostPattern={hostPatternOf(service)} serviceType={service.type} />
        };
      })}
    >
      <Badge tone="outline" tabIndex={0} style={{ minWidth: 0 }}>
        <Icon name="proxy" className="shrink-0" />
        <span className="truncate">{accessItemLabel(item)}</span>
      </Badge>
    </InlineAccessHoverCard>
  );
};

const Access = ({
  session,
  orgId,
  projectId
}: {
  session: TAgentVaultSession;
  orgId: string;
  projectId: string;
}) => {
  const items = toAccessItems(session);
  const hidden = items.slice(ACCESS_ITEMS_SHOWN);
  return (
    <Inline gap={4} align="center" wrap={false} style={{ minWidth: 0 }}>
      {items.slice(0, ACCESS_ITEMS_SHOWN).map((item) => (
        <AccessBadge key={accessItemKey(item)} item={item} orgId={orgId} projectId={projectId} />
      ))}
      {hidden.length > 0 && (
        <Tooltip content={hidden.map(accessItemLabel).join(", ")}>
          <Meta tabIndex={0}>+{hidden.length}</Meta>
        </Tooltip>
      )}
    </Inline>
  );
};

const Expiry = ({ session }: { session: TAgentVaultSession }) => {
  const app = appOf(session);
  if (app) return <AppSessionExpiry app={app} />;
  if (!session.expiresAt) return <NoExpiry />;
  return (
    <Tooltip content={formatTimestamp(session.expiresAt)}>
      <span>{formatSessionExpiry(session.expiresAt)}</span>
    </Tooltip>
  );
};

const SessionMenu = ({
  session,
  canEdit,
  canRevoke,
  onView,
  onEdit,
  onRevoke
}: {
  session: TAgentVaultSession;
  canEdit: boolean;
  canRevoke: boolean;
  onView: () => void;
  onEdit: () => void;
  onRevoke: () => void;
}) => {
  const isActive = session.status === AgentVaultSessionStatus.Active;
  return (
    <>
      <DropdownMenuItem onSelect={onView}>
        <Icon name="file-text" />
        查看详情
      </DropdownMenuItem>
      {canEditSession(session) && canEdit && (
        <DropdownMenuItem onSelect={onEdit}>
          <Icon name="pencil" />
          编辑会话
        </DropdownMenuItem>
      )}
      {canRevoke && (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            disabledReason={isActive ? undefined : "Only an active session can be revoked"}
            onSelect={onRevoke}
          >
            <Icon name="x" />
            吊销会话
          </DropdownMenuItem>
        </>
      )}
    </>
  );
};

const ScopeToggle = ({
  scope,
  onChange
}: {
  scope: AgentVaultSessionScope;
  onChange: (next: AgentVaultSessionScope) => void;
}) => (
  <ToggleGroup
    type="single"
    aria-label="会话范围"
    value={scope}
    onValueChange={(next) => {
      if (next) onChange(next as AgentVaultSessionScope);
    }}
  >
    <ToggleGroupItem value={AgentVaultSessionScope.All}>所有会话</ToggleGroupItem>
    <ToggleGroupItem value={AgentVaultSessionScope.Mine}>我的会话</ToggleGroupItem>
  </ToggleGroup>
);

const SessionsEmpty = ({
  orgId,
  projectId,
  canManageServices,
  isFiltered,
  hasFilters,
  canStartSession,
  onClearFilters
}: {
  orgId: string;
  projectId: string;
  canManageServices: boolean;
  isFiltered: boolean;
  hasFilters: boolean;
  canStartSession: boolean;
  onClearFilters: () => void;
}) => {
  if (isFiltered) return <NoResultsState filters={hasFilters} onClear={onClearFilters} />;
  if (canStartSession)
    return (
      <EmptyState
        size="sm"
        media="bare"
        icon="id-card"
        title="暂无会话"
        description="创建会话以获取供 Agent 运行的令牌。"
      />
    );
  if (!canManageServices)
    return (
      <EmptyState
        size="sm"
        media="bare"
        icon="package"
        title="尚未向您授予任何权限"
        description="请联系管理员为您授予访问包，或单独授予服务或技能。"
      />
    );
  return (
    <EmptyState
      size="sm"
      media="bare"
      icon="id-card"
      title="暂无会话"
      description="请先添加服务，然后单独或通过访问包使用该服务创建会话。Agent 还需要通过代理进行路由。"
      actions={
        <Button variant="outline" asChild>
          <Link
            to={v4Path("/organizations/$orgId/projects/agent-vault/$projectId/services")}
            params={{ orgId, projectId }}
            search={allResourcesSearch}
          >
            前往服务
          </Link>
        </Button>
      }
    />
  );
};

const sessionColumns = ({
  orgId,
  projectId,
  onOpen
}: {
  orgId: string;
  projectId: string;
  onOpen: (sessionId: string) => void;
}): DataTableColumn<TAgentVaultSession>[] => [
  {
    id: "label",
    header: "标签",
    primary: true,
    width: 224,
    text: (row) => row.label ?? "",
    render: (row) => (
      <RowButton
        onClick={() => onOpen(row.id)}
        title={row.label ?? undefined}
        style={{ maxWidth: "100%" }}
      >
        {row.label ? (
          <span className="truncate">{row.label}</span>
        ) : (
          <Meta mono={false}>无标签</Meta>
        )}
      </RowButton>
    )
  },
  {
    id: "identity",
    header: "身份",
    grow: true,
    minWidth: 208,
    text: (row) => {
      const app = appOf(row);
      return app ? mcpAppLabel(app) : displayName(row.actor);
    },
    media: identityMedia,
    render: identityName,
    badges: identityBadges,
    secondary: identityBehalf
  },
  {
    id: "access",
    header: "访问",
    width: 264,
    render: (row) => {
      if (appOf(row)) return <AppSessionAccess session={row} />;
      return toAccessItems(row).length ? (
        <Access session={row} orgId={orgId} projectId={projectId} />
      ) : null;
    }
  },
  {
    id: "created",
    header: "已创建",
    width: 176,
    render: (row) => (
      <Meta mono={false}>{format(new Date(row.createdAt), "MMM dd, yyyy hh:mm a")}</Meta>
    )
  },
  {
    id: "expires",
    header: "到期",
    width: 112,
    render: (row) =>
      row.status === AgentVaultSessionStatus.Revoked ? null : <Expiry session={row} />
  },
  {
    id: "status",
    header: "状态",
    width: 112,
    render: (row) => {
      const { label, tone, icon } = STATUS[row.status];
      return (
        <StatusText tone={tone} icon={icon}>
          {label}
        </StatusText>
      );
    }
  }
];

const Sessions = ({ orgId, projectId }: { orgId: string; projectId: string }) => {
  const agentVault = useV4Adapter("agentVault");
  const navigate = useNavigate();
  const { sessionId } = useSearch({ from: route });
  const [focusLabel, setFocusLabel] = useState(false);
  const [sessionToRevoke, setSessionToRevoke] = useState<TAgentVaultSession | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const setSessionId = (next: string | undefined, labelIntent = false) => {
    setFocusLabel(labelIntent);
    navigate({
      to: route,
      params: { orgId, projectId },
      search: (prev) => ({ ...prev, sessionId: next })
    });
  };
  const { permission } = useProjectPermission(projectId);
  const canActOn = useCanActOnSession(projectId);
  const canReadAnySession = permission.can(
    ProjectPermissionAgentVaultSessionActions.ReadAny,
    ProjectPermissionSub.AgentVaultSessions
  );
  const canReadSessionLogSettings = permission.can(
    ProjectPermissionActions.Read,
    ProjectPermissionSub.Settings
  );
  const canManageServices = canManageAgentVaultServices(permission);

  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounce(search);
  const [filters, setFilters] = useState<FilterBarFilter[]>([]);
  const [scope, setScope] = useState(() => {
    const stored = getUserTablePreference(
      TABLE,
      PreferenceKey.SessionScope,
      AgentVaultSessionScope.All
    );
    return Object.values(AgentVaultSessionScope).includes(stored)
      ? stored
      : AgentVaultSessionScope.All;
  });
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = usePageSize(TABLE, 20);

  const statuses = (filters.find((filter) => filter.field === "status")?.values ??
    []) as AgentVaultSessionStatus[];
  const { metadataFilter, metadataFilterError } = useAppliedMetadataFilter(filters);

  const { data, isPending } = agentVault.useSessions(orgId, projectId, {
    scope: canReadAnySession ? scope : AgentVaultSessionScope.Mine,
    statuses,
    search: debouncedSearch.trim() || undefined,
    metadata: metadataFilter,
    limit: perPage,
    offset: (page - 1) * perPage
  });
  const canStartSession = useCanStartSession(orgId, projectId);

  const sessions = data?.sessions ?? [];
  const totalCount = data?.totalCount ?? 0;

  useEffect(() => {
    const lastPage = Math.max(1, Math.ceil(totalCount / perPage));
    if (!isPending && page > lastPage) setPage(lastPage);
  }, [totalCount, page, perPage, isPending]);

  const isFiltered =
    Boolean(debouncedSearch.trim()) || statuses.length > 0 || Boolean(metadataFilter);
  useAgentVaultCreateIntent(() => setIsCreateOpen(true), canStartSession);

  const columns = sessionColumns({ orgId, projectId, onOpen: (id) => setSessionId(id) });

  const rowActions: DataTableRowActions<TAgentVaultSession> = {
    menuLabel: "Session options",
    renderMenu: (row) => (
      <SessionMenu
        session={row}
        canEdit={canActOn(row, "edit")}
        canRevoke={canActOn(row, "revoke")}
        onView={() => setSessionId(row.id)}
        onEdit={() => setSessionId(row.id, true)}
        onRevoke={() => setSessionToRevoke(row)}
      />
    )
  };

  return (
    <TooltipProvider>
      <Stack gap={24}>
        <PageHeader
          title="会话"
          description="创建会话，让您的 Agent 访问所需的服务。"
          badges={<DocumentationLink href={AGENT_VAULT_DOCS.sessions} subject="sessions" />}
          actions={
            <CreateSessionButton
              orgId={orgId}
              projectId={projectId}
              onClick={() => setIsCreateOpen(true)}
            />
          }
        />
        <AgentVaultIntro />
        {canReadSessionLogSettings && <SessionLogAlerts orgId={orgId} projectId={projectId} />}
        <FilterBar
          label="会话筛选条件"
          editor="batched"
          fields={FILTER_FIELDS}
          value={filters}
          onChange={(next) => {
            setFilters(next);
            setPage(1);
          }}
          search={
            <Input
              icon="search"
              aria-label="搜索会话"
              placeholder="按标签、身份、邮箱、应用或访问包搜索..."
              slashShortcut
              maxLength={255}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          }
          actions={
            canReadAnySession ? (
              <ScopeToggle
                scope={scope}
                onChange={(next) => {
                  setScope(next);
                  setPage(1);
                  setUserTablePreference(TABLE, PreferenceKey.SessionScope, next);
                }}
              />
            ) : undefined
          }
        />
        {metadataFilterError && <Alert tone="bad">{metadataFilterError}</Alert>}
        <DataTable
          label="会话"
          rows={sessions}
          columns={columns}
          loading={isPending}
          getRowId={(row) => row.id}
          rowLabel={(row) => {
            const app = appOf(row);
            return row.label ?? (app ? mcpAppLabel(app) : displayName(row.actor));
          }}
          rowActions={rowActions}
          empty={
            <SessionsEmpty
              orgId={orgId}
              projectId={projectId}
              canManageServices={canManageServices}
              isFiltered={isFiltered}
              hasFilters={filters.length > 0}
              canStartSession={canStartSession}
              onClearFilters={() => {
                setSearch("");
                setFilters([]);
                setPage(1);
              }}
            />
          }
          pagination={
            totalCount > 0 ? (
              <Pagination
                label="会话页面"
                variant="compact"
                page={page}
                onPageChange={setPage}
                total={totalCount}
                pageSize={perPage}
                pageSizeOptions={[10, 20, 50, 100]}
                onPageSizeChange={(next) => {
                  setPerPage(next);
                  setPage(1);
                }}
              />
            ) : undefined
          }
        />
        <SessionDetailsSheet
          orgId={orgId}
          projectId={projectId}
          sessionId={sessionId}
          loaded={sessions.find((session) => session.id === sessionId)}
          focusLabel={focusLabel}
          onClose={() => setSessionId(undefined)}
          onRevoke={setSessionToRevoke}
        />
        <RevokeSessionDialog
          orgId={orgId}
          projectId={projectId}
          session={sessionToRevoke}
          onClose={() => setSessionToRevoke(null)}
        />
        <CreateSessionSheet
          orgId={orgId}
          projectId={projectId}
          open={isCreateOpen}
          onOpenChange={setIsCreateOpen}
        />
      </Stack>
    </TooltipProvider>
  );
};

// Sessions are an admin page: members start theirs from My services and My access bundles.
export const AgentVaultSessionsPage = () => {
  const { orgId, projectId } = useParams({ from: route });
  const { permission, isPending } = useProjectPermission(projectId);
  const canReadAnySession = permission.can(
    ProjectPermissionAgentVaultSessionActions.ReadAny,
    ProjectPermissionSub.AgentVaultSessions
  );
  if (!isPending && !canReadAnySession)
    return (
      <>
        <PageTitle title="会话" />
        <AccessRestricted />
      </>
    );
  return <Sessions key={projectId} orgId={orgId} projectId={projectId} />;
};
