import { useCallback, useEffect, useMemo, useState } from "react";
import { type DateRange } from "react-day-picker";
import {
  FilterBar,
  type FilterBarField,
  type FilterBarFilter,
  type FilterBarOption
} from "@infisical/cipher/patterns/filter-bar";
import { Alert, AlertDescription } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { DataTable, type DataTableColumn } from "@infisical/cipher/ui/data-table";
import { DateRangePicker } from "@infisical/cipher/ui/date-range-picker";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Json, type JsonValue } from "@infisical/cipher/ui/json";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { MiddleTruncate } from "@infisical/cipher/ui/middle-truncate";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { PageHeader } from "@infisical/cipher/ui/page-header";
import { RowButton } from "@infisical/cipher/ui/row-link";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Tabs } from "@infisical/cipher/ui/tabs";
import { Heading, Meta } from "@infisical/cipher/ui/text";
import { ToggleGroup, ToggleGroupItem } from "@infisical/cipher/ui/toggle-group";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { endOfMinute } from "date-fns";

import { AuditLogsUpgradeIntent } from "@app/components/license/UpgradeGate/capability-upgrade-intents";
import { PageTitle } from "@app/components/PageTitle";
import {
  OrgPermissionAuditLogsActions,
  OrgPermissionSubjects
} from "@app/context/OrgPermissionContext/types";
import { Timezone } from "@app/helpers/datetime";
import {
  eventToNameMap,
  projectToEventsMap,
  userAgentTypeToNameMap
} from "@app/hooks/api/auditLogs/constants";
import { ActorType, EventType, UserAgentType } from "@app/hooks/api/auditLogs/enums";
import type {
  Actor,
  AuditLog,
  TGeneratedAuditLogFilter,
  TGetAuditLogsFilter
} from "@app/hooks/api/auditLogs/types";
import {
  AUDIT_LOG_EVENT_CLASSES,
  auditLogEventClassToNameMap
} from "@app/hooks/api/auditLogSettings/constants";
import type { AuditLogEventClass } from "@app/hooks/api/auditLogSettings/types";
import { SearchIdentitiesScope } from "@app/hooks/api/identities/types";
import { ProjectType } from "@app/hooks/api/projects/types";

import { useDebounced } from "../../access/org/use-debounced";
import { useOrgId, useOrgPermission } from "../../access/permissions";
import { AccessRestricted, orgPermission } from "../../access/ui";
import { useV4Adapter } from "../../data/adapters";
import { useV4Session } from "../../data/session/contract";
import { useUpgradeGate } from "../../license";
import { v4Path } from "../../links";
import { useOrgPageScope } from "../../shell/page-scope";
import { aiFilters, aiRange, AskAiInput } from "./ask-ai";
import { AUDIT_LOG_RANGE_PRESETS, DEFAULT_AUDIT_LOG_RANGE } from "./date-range-presets";
import { EventClassesCard } from "./event-classes";
import { AuditLogStreamsTab } from "./streams/streams";

const PAGE_SIZE = 100;
const EMBEDDED_PAGE_SIZE = 10;

const tabs = [
  { value: "audit-logs", label: "审计日志" },
  { value: "streams", label: "外部日志流" },
  { value: "settings", label: "设置" }
];

const actorTypeLabel: Partial<Record<ActorType, string>> = {
  [ActorType.USER]: "User",
  [ActorType.IDENTITY]: "Machine identity",
  [ActorType.SERVICE]: "Service token",
  [ActorType.PLATFORM]: "Platform",
  [ActorType.KMIP_CLIENT]: "KMIP client",
  [ActorType.ACME_PROFILE]: "ACME profile",
  [ActorType.ACME_ACCOUNT]: "ACME account",
  [ActorType.EST_ACCOUNT]: "EST account",
  [ActorType.MICROSOFT_AUTOENROLLMENT_ACCOUNT]: "Microsoft autoenrollment account",
  [ActorType.AGENT_VAULT_PROXY]: "Agent Vault proxy",
  [ActorType.UNKNOWN_USER]: "Unknown user"
};

const dateParts = (date: Date, timezone: Timezone, options: Intl.DateTimeFormatOptions = {}) =>
  Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone === Timezone.UTC ? "UTC" : undefined,
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      ...options
    })
      .formatToParts(date)
      .map(({ type, value }) => [type, value])
  );
const formatTime = (at: string, timezone: Timezone) => {
  const parts = dateParts(new Date(at), timezone, { second: "2-digit" });
  return `${parts.month} ${parts.day}, ${parts.hour}:${parts.minute}:${parts.second}`;
};
const formatMoment = (date: Date, timezone = Timezone.Local) => {
  const parts = dateParts(date, timezone);
  return `${parts.month} ${parts.day}, ${parts.hour}:${parts.minute}`;
};
const zoneName = (at: string, timezone: Timezone) =>
  dateParts(new Date(at), timezone, { timeZoneName: "short" }).timeZoneName;

const utcToWallClock = (date: Date) =>
  new Date(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds()
  );
const wallClockToUtc = (date: Date) =>
  new Date(
    Date.UTC(
      date.getFullYear(),
      date.getMonth(),
      date.getDate(),
      date.getHours(),
      date.getMinutes(),
      date.getSeconds()
    )
  );
const convertRange = (value: DateRange | undefined, convert: (date: Date) => Date) =>
  value?.from && value.to ? { from: convert(value.from), to: convert(value.to) } : value;

const actorName = (actor: Actor) => {
  switch (actor.type) {
    case ActorType.USER:
      return actor.metadata.email;
    case ActorType.IDENTITY:
    case ActorType.SERVICE:
    case ActorType.KMIP_CLIENT:
      return actor.metadata.name;
    case ActorType.ACME_PROFILE:
    case ActorType.EST_ACCOUNT:
    case ActorType.MICROSOFT_AUTOENROLLMENT_ACCOUNT:
      return actor.metadata.profileId;
    case ActorType.ACME_ACCOUNT:
      return actor.metadata.accountId;
    case ActorType.AGENT_VAULT_PROXY:
      return actor.metadata.agentVaultProxyId;
    default:
      return actorTypeLabel[actor.type] ?? actor.type;
  }
};
const isMachine = (actor: Actor) => actor.type !== ActorType.USER;

const metadataOf = (log: AuditLog) => (log.event.metadata ?? {}) as Record<string, unknown>;
const stringField = (log: AuditLog, keys: string[]) => {
  const metadata = metadataOf(log);
  const found = keys.map((key) => metadata[key]).find((value) => typeof value === "string");
  return typeof found === "string" && found ? found : undefined;
};
const environmentOf = (log: AuditLog) => stringField(log, ["environment"]);
const targetOf = (log: AuditLog) =>
  stringField(log, ["secretKey", "dn", "keyName", "email", "name"]);
const sourceOf = (log: AuditLog) =>
  userAgentTypeToNameMap[log.userAgentType] ?? log.userAgentType ?? "Unknown";

const truncate = {
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap"
} as const;

const makeColumns = (
  onOpen: (log: AuditLog) => void,
  showProject: boolean,
  showActor: boolean,
  timezone: Timezone
): DataTableColumn<AuditLog>[] => [
  {
    id: "time",
    header: `时间（${timezone === Timezone.UTC ? "UTC" : "Local"}）`,
    width: 184,
    mono: true,
    render: (row) => formatTime(row.createdAt, timezone)
  },
  ...(showActor
    ? [
        {
          id: "actor",
          header: "参与者",
          width: 264,
          maxWidth: 264,
          text: (row: AuditLog) => actorName(row.actor),
          render: (row: AuditLog) => <MiddleTruncate text={actorName(row.actor)} />
        }
      ]
    : []),
  {
    id: "event",
    header: "事件",
    grow: true,
    minWidth: showActor ? undefined : 240,
    maxWidth: 380,
    primary: true,
    mono: true,
    text: (row) => row.event.type,
    render: (row) => {
      const detail = [showProject && row.projectName, environmentOf(row), targetOf(row)]
        .filter(Boolean)
        .join(", ");
      return (
        <Inline
          gap={12}
          align="baseline"
          wrap={false}
          style={{ minWidth: 0, overflow: "hidden" }}
          title={[row.event.type, detail].filter(Boolean).join(", ")}
        >
          <RowButton
            onClick={() => onOpen(row)}
            style={{ minWidth: 0, flexShrink: 1, font: "inherit" }}
          >
            <code style={truncate}>{row.event.type}</code>
          </RowButton>
          {detail && (
            <Meta
              mono={false}
              style={{ ...truncate, flex: "1 1 0", minWidth: "var(--cipher-space-48)" }}
            >
              {detail}
            </Meta>
          )}
        </Inline>
      );
    }
  },
  {
    id: "source",
    header: "来源",
    width: showActor ? 280 : 200,
    render: (row) => (
      <Inline gap={8} align="baseline" wrap={false} style={{ minWidth: 0, overflow: "hidden" }}>
        {sourceOf(row)}
        <Meta style={truncate}>{row.ipAddress}</Meta>
      </Inline>
    )
  }
];

export const LogDetails = ({
  log,
  timezone,
  onClose
}: {
  log: AuditLog | null;
  timezone: Timezone;
  onClose: () => void;
}) => (
  <Sheet open={Boolean(log)} onOpenChange={(open) => !open && onClose()}>
    <SheetContent size="lg">
      {log && (
        <>
          <SheetHeader>
            <SheetTitle>
              <code>{log.event.type}</code>
            </SheetTitle>
            <SheetDescription>
              {eventToNameMap[log.event.type] ?? log.event.type},{" "}
              {formatTime(log.createdAt, timezone)}
              {` ${zoneName(log.createdAt, timezone)}`}
            </SheetDescription>
          </SheetHeader>
          <SheetBody>
            <Stack gap={24}>
              <DataList
                variant="props"
                items={[
                  [
                    "Actor",
                    isMachine(log.actor) ? (
                      <code key="actor">{actorName(log.actor)}</code>
                    ) : (
                      actorName(log.actor)
                    )
                  ],
                  ["Actor type", actorTypeLabel[log.actor.type] ?? log.actor.type],
                  ["Project", log.projectName ?? "Organization"],
                  ["Environment", environmentOf(log) ?? "None"],
                  ["Resource", targetOf(log) ? <code key="target">{targetOf(log)}</code> : "None"],
                  ["Source", sourceOf(log)],
                  ["IP address", <Meta key="ip">{log.ipAddress}</Meta>],
                  ["Event ID", <Meta key="id">{log.id}</Meta>]
                ]}
              />
              <Stack gap={8}>
                <Heading level={3} size="subsection">
                  事件元数据
                </Heading>
                <Json
                  label="事件元数据"
                  value={metadataOf(log) as JsonValue}
                  defaultExpandDepth={2}
                />
              </Stack>
            </Stack>
          </SheetBody>
        </>
      )}
    </SheetContent>
  </Sheet>
);

export type AuditLogsProject = { id: string; type: ProjectType };

const productsWithoutSecrets = new Set<ProjectType>([
  ProjectType.CertificateManager,
  ProjectType.SecretScanning,
  ProjectType.PAM,
  ProjectType.AgentVault,
  ProjectType.KMS
]);

const projectScopedFields = new Set(["environment", "secret_path", "secret_key"]);

const DateRangeControls = ({
  range,
  custom,
  timezone,
  onRangeChange,
  onCustomChange,
  onTimezoneChange
}: {
  range: string;
  custom?: DateRange;
  timezone: Timezone;
  onRangeChange: (range: string) => void;
  onCustomChange: (range: DateRange) => void;
  onTimezoneChange: (timezone: Timezone) => void;
}) => {
  const utc = timezone === Timezone.UTC;
  const preset = AUDIT_LOG_RANGE_PRESETS.some((item) => item.value === range);
  let pickerValue: DateRange | undefined;
  if (!preset) pickerValue = utc ? convertRange(custom, utcToWallClock) : custom;
  return (
    <>
      <ToggleGroup
        type="single"
        aria-label="日期范围"
        value={range}
        onValueChange={(next) => {
          if (AUDIT_LOG_RANGE_PRESETS.some((item) => item.value === next)) onRangeChange(next);
        }}
      >
        {AUDIT_LOG_RANGE_PRESETS.map((item) => (
          <ToggleGroupItem key={item.value} value={item.value}>
            {item.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <DateRangePicker
        aria-label="自定义日期范围"
        commit="apply"
        align="end"
        placeholder="自定义"
        disabled={{ after: utc ? utcToWallClock(new Date()) : new Date() }}
        value={pickerValue}
        withTime
        formatRange={({ from, to }) => `${formatMoment(from)} to ${formatMoment(to)}`}
        onValueChange={(next) => {
          if (!next?.from || !next.to) return;
          onCustomChange((utc ? convertRange(next, wallClockToUtc) : next) ?? next);
        }}
      />
      <ToggleGroup
        type="single"
        aria-label="时区"
        value={timezone}
        onValueChange={(next) => {
          if (next === Timezone.Local || next === Timezone.UTC) onTimezoneChange(next);
        }}
      >
        <ToggleGroupItem value={Timezone.Local}>本地</ToggleGroupItem>
        <ToggleGroupItem value={Timezone.UTC}>UTC</ToggleGroupItem>
      </ToggleGroup>
    </>
  );
};

const LogsTable = ({
  project,
  actorId,
  onUpgrade
}: {
  project?: AuditLogsProject;
  actorId?: string;
  onUpgrade?: () => void;
}) => {
  const { projects } = useV4Session();
  const org = useV4Adapter("org");
  const access = useV4Adapter("access");
  const { data: storage } = useV4Adapter("auditLogs").useStorage();
  const [range, setRange] = useState<string>(DEFAULT_AUDIT_LOG_RANGE.value);
  const [custom, setCustom] = useState<DateRange>();
  const [anchor, setAnchor] = useState(() => Date.now());
  const [filters, setFilters] = useState<FilterBarFilter[]>([]);
  const [opened, setOpened] = useState<AuditLog | null>(null);
  const [timezone, setTimezone] = useState(Timezone.Local);
  // The search an AI answer replaced, which Revert puts back
  const [beforeAi, setBeforeAi] = useState<{
    filters: FilterBarFilter[];
    range: string;
    custom?: DateRange;
  } | null>(null);
  const [aiActor, setAiActor] = useState<FilterBarOption>();
  const canAskAi = !actorId && (!project || project.type === ProjectType.SecretManager);
  const utc = timezone === Timezone.UTC;
  const columns = useMemo(
    () => makeColumns(setOpened, !project, !actorId, timezone),
    [project, actorId, timezone]
  );
  const pageSize = actorId ? EMBEDDED_PAGE_SIZE : PAGE_SIZE;
  const preset = AUDIT_LOG_RANGE_PRESETS.find((item) => item.value === range);
  const active =
    !preset && custom?.from && custom.to
      ? {
          from: custom.from.getTime(),
          to: Math.min(endOfMinute(custom.to).getTime(), anchor),
          title: `${formatMoment(custom.from, timezone)} 至 ${formatMoment(custom.to, timezone)}${utc ? " UTC" : ""}`
        }
      : {
          from: anchor - (preset ?? DEFAULT_AUDIT_LOG_RANGE).ms,
          to: anchor,
          title: (preset ?? DEFAULT_AUDIT_LOG_RANGE).title
        };

  const value = (field: string) => filters.find((filter) => filter.field === field)?.values ?? [];
  const projectId = project?.id ?? value("project")[0] ?? null;
  const projectType = project?.type ?? projects.find((entry) => entry.id === projectId)?.type;
  const hasSecrets = !projectType || !productsWithoutSecrets.has(projectType);
  const hasCertificates = !projectType || projectType === ProjectType.CertificateManager;
  // The AI answers inside a project only for Secrets Management, and at the organization level otherwise
  const aiProjectId = (projectType === ProjectType.SecretManager && projectId) || undefined;
  const actorType = value("actor")[0] as ActorType | undefined;
  const pickedActorId = value("actor_id")[0] ?? "";
  const [pickedActorType, pickedActor] = pickedActorId.includes(":")
    ? pickedActorId.split(":")
    : [undefined, pickedActorId];
  const eventTypes = (projectType && projectToEventsMap[projectType]) || Object.values(EventType);
  const pickedEvents = new Set(value("event"));
  const everyEvent = eventTypes.every((type) => pickedEvents.has(type));

  const users = access.useProjectUsers(projectId ?? "", false, [], { enabled: Boolean(projectId) });
  const identities = access.useProjectIdentities(
    { projectId: projectId ?? "", limit: 100 },
    { enabled: Boolean(projectId) }
  );
  const orgId = useOrgId();
  const orgActors = !projectId && !actorId;
  const [actorSearch, setActorSearch] = useState("");
  const actorQuery = useDebounced(actorSearch.trim());
  const orgUsers = access.useOrgUsers(orgId, { enabled: orgActors });
  const orgIdentities = access.useSearchOrgIdentities(
    {
      orgId,
      offset: 0,
      limit: 100,
      scope: [SearchIdentitiesScope.OrganizationScope],
      search: actorQuery ? { name: { $contains: actorQuery } } : {}
    },
    { enabled: orgActors }
  );
  const orgActorOptions = [
    ...(actorType && actorType !== ActorType.USER ? [] : (orgUsers.data ?? []))
      .filter(({ user }) =>
        [user.email, user.username].some((text) =>
          text?.toLowerCase().includes(actorQuery.toLowerCase())
        )
      )
      .map(({ user }) => ({
        value: `${ActorType.USER}:${user.id}`,
        label: user.email || user.username
      })),
    ...(actorType && actorType !== ActorType.IDENTITY
      ? []
      : (orgIdentities.data?.identities ?? [])
    ).map(({ identity }) => ({
      value: `${ActorType.IDENTITY}:${identity.id}`,
      label: identity.name
    }))
  ];
  // The AI can name an actor these lists don't hold, so its option keeps the chip readable
  const withAiActor = (options: FilterBarOption[]) =>
    aiActor && !options.some((option) => option.value === aiActor.value)
      ? [...options, aiActor]
      : options;
  const actorOptions = [
    ...(actorType && actorType !== ActorType.USER ? [] : (users.data ?? [])).map((member) => ({
      value: `${ActorType.USER}:${member.user.id}`,
      label: member.user.email || member.user.username
    })),
    ...(actorType && actorType !== ActorType.IDENTITY
      ? []
      : (identities.data?.identityMemberships ?? [])
    ).map((membership) => ({
      value: `${ActorType.IDENTITY}:${membership.identity.id}`,
      label: membership.identity.name
    }))
  ];

  const query: TGetAuditLogsFilter = {
    startDate: new Date(active.from),
    endDate: new Date(active.to),
    limit: pageSize,
    eventType: everyEvent ? [] : (value("event") as EventType[]),
    eventClass: value("class") as AuditLogEventClass[],
    actorType: actorType ?? ((pickedActorType || undefined) as ActorType | undefined),
    actor: actorId ?? (pickedActor || undefined),
    userAgentType: value("source")[0] as UserAgentType | undefined,
    environment: (hasSecrets && projectId && value("environment")[0]) || undefined,
    secretPath: (hasSecrets && projectId && value("secret_path")[0]) || undefined,
    secretKey: (hasSecrets && projectId && value("secret_key")[0]) || undefined,
    certificate: (hasCertificates && value("certificate")[0]) || undefined,
    projectId: projectId ?? undefined
  };
  const { data, isPending, error, hasNextPage, isFetchingNextPage, fetchNextPage, refetch } =
    org.useAuditLogs(query, projectId, { enabled: !onUpgrade });
  const pages = error || onUpgrade ? [] : (data?.pages ?? []);
  const rows = pages.flat();
  const canLoadMore = hasNextPage && pages[pages.length - 1]?.length === pageSize;
  const filtered = filters.some((filter) => filter.values.length > 0);

  const fields: FilterBarField[] = [
    {
      key: "event",
      label: "事件类型",
      type: "multi-select",
      searchable: true,
      options: eventTypes.map((type) => ({
        value: type,
        label: eventToNameMap[type] ?? type
      }))
    },
    {
      key: "class",
      label: "事件类别",
      type: "multi-select",
      options: AUDIT_LOG_EVENT_CLASSES.map((eventClass) => ({
        value: eventClass,
        label: auditLogEventClassToNameMap[eventClass]
      }))
    },
    ...(actorId
      ? []
      : [
          {
            key: "actor",
            label: "操作者类型",
            type: "select" as const,
            options: Object.values(ActorType).map((type) => ({
              value: type,
              label: actorTypeLabel[type] ?? type
            }))
          }
        ]),
    ...(projectId && !actorId
      ? [
          {
            key: "actor_id",
            label: "参与者",
            type: "select" as const,
            searchable: true,
            options: withAiActor(actorOptions)
          }
        ]
      : []),
    ...(orgActors
      ? [
          {
            key: "actor_id",
            label: "参与者",
            type: "select" as const,
            searchable: true,
            options: withAiActor(orgActorOptions),
            onSearch: setActorSearch,
            loading: actorSearch.trim() !== actorQuery || orgIdentities.isPending
          }
        ]
      : []),
    ...(project
      ? []
      : [
          {
            key: "project",
            label: "项目",
            type: "select" as const,
            searchable: true,
            options: projects.map((entry) => ({ value: entry.id, label: entry.name }))
          }
        ]),
    ...(hasSecrets && (projectId || !actorId)
      ? [
          {
            key: "environment",
            label: "环境",
            type: "text" as const,
            verb: "is",
            placeholder: "production"
          },
          {
            key: "secret_path",
            label: "密钥路径",
            type: "text" as const,
            verb: "is",
            placeholder: "/app/services"
          },
          {
            key: "secret_key",
            label: "密钥",
            type: "text" as const,
            verb: "is",
            placeholder: "API_KEY"
          }
        ]
      : []),
    ...(hasCertificates
      ? [
          {
            key: "certificate",
            label: "证书",
            type: "text" as const,
            verb: "is",
            placeholder: "api.example.com"
          }
        ]
      : []),
    {
      key: "source",
      label: "来源",
      type: "select",
      options: Object.values(UserAgentType).map((type) => ({
        value: type,
        label: userAgentTypeToNameMap[type]
      }))
    }
  ];

  const reset = () => setAnchor(Date.now());
  const applyFilters = (next: FilterBarFilter[]) => {
    setFilters(next);
    setBeforeAi(null);
    reset();
  };
  const applyAiAnswer = (answer: TGeneratedAuditLogFilter) => {
    setBeforeAi({ filters, range, custom });
    // An answer can set a field the selected project type doesn't offer, such as certificate in a PAM project
    setFilters(
      aiFilters(answer, filters, aiProjectId ? ["project"] : []).filter(({ field }) =>
        fields.some(({ key }) => key === field)
      )
    );
    if (answer.filter.actor && answer.actorName) {
      setAiActor({
        value: `${answer.filter.actorType}:${answer.filter.actor}`,
        label: answer.actorName
      });
    }
    const time = aiRange(answer);
    if (time) {
      setRange(time.range);
      if (time.custom) setCustom(time.custom);
    }
    reset();
  };
  const revertAiAnswer = () => {
    if (!beforeAi) return;
    setFilters(beforeAi.filters);
    setRange(beforeAi.range);
    setCustom(beforeAi.custom);
    setBeforeAi(null);
    reset();
  };
  // Names mean more to the AI than the IDs these fields hold
  const namedFields = new Set(["actor_id", "project"]);
  const aiCurrentFilters = filters
    .flatMap(({ field, values }) => {
      const entry = fields.find(({ key }) => key === field);
      const options = entry && "options" in entry && namedFields.has(field) ? entry.options : [];
      return values.map((raw) => ({
        property: field,
        value: (options.find((option) => option.value === raw)?.label ?? raw).slice(0, 500)
      }));
    })
    .slice(0, 25);
  const warnings: Record<string, string> = {
    ...(projectId
      ? {}
      : Object.fromEntries(
          [...projectScopedFields].map((field) => [field, "Ignored without a project filter."])
        )),
    ...(pickedActorId && !actorType && !pickedActorType
      ? { actor_id: "Add an actor type filter to match this ID." }
      : {})
  };

  let empty = (
    <EmptyState
      size="sm"
      media={actorId ? undefined : "bare"}
      icon="history"
      title={actorId ? `${active.title} 内暂无事件` : "没有匹配这些筛选条件的事件"}
      description={actorId ? undefined : `${active.title} 内暂无内容。请尝试更宽的日期范围。`}
      actions={
        filtered ? (
          <Button
            variant="outline"
            onClick={() => {
              setFilters([]);
              reset();
            }}
          >
            清除筛选
          </Button>
        ) : undefined
      }
    />
  );
  if (filtered && !actorId)
    empty = (
      <NoResultsState
        filters
        onClear={() => {
          setFilters([]);
          reset();
        }}
      />
    );
  if (onUpgrade)
    empty = (
      <EmptyState
        ghost={false}
        size="sm"
        media="bare"
        icon="lock"
        title="升级您的方案以查看审计日志"
        actions={
          <Button variant="outline" onClick={onUpgrade}>
            查看方案
          </Button>
        }
      />
    );
  else if (error)
    empty = (
      <EmptyState
        ghost={false}
        size="sm"
        media="bare"
        icon="alert"
        title="无法加载审计日志"
        actions={
          <Button variant="outline" onClick={() => refetch()}>
            重试
          </Button>
        }
      />
    );
  else if (storage?.storageDisabled)
    empty = (
      <EmptyState size="sm" media="bare" icon="history" title="审计日志存储已禁用" />
    );

  const filterBar = (
    <FilterBar
      label="审计日志筛选器"
      editor="batched"
      fields={fields}
      value={filters}
      onChange={applyFilters}
      warnings={warnings}
      baseline={beforeAi?.filters}
      onRevert={beforeAi ? revertAiAnswer : undefined}
      width={canAskAi ? "fill" : undefined}
      search={
        canAskAi ? (
          <AskAiInput
            projectId={aiProjectId}
            searchKey={JSON.stringify([filters, range, custom])}
            refining={Boolean(beforeAi)}
            currentFilters={aiCurrentFilters}
            timezone={utc ? "UTC" : Intl.DateTimeFormat().resolvedOptions().timeZone}
            onAnswer={applyAiAnswer}
          />
        ) : undefined
      }
      actions={
        <DateRangeControls
          range={range}
          custom={custom}
          timezone={timezone}
          onRangeChange={(next) => {
            setRange(next);
            reset();
          }}
          onCustomChange={(next) => {
            setCustom(next);
            setRange("custom");
            reset();
          }}
          onTimezoneChange={setTimezone}
        />
      }
    />
  );
  const table = (
    <DataTable<AuditLog>
      key={[active.from, active.to, JSON.stringify(filters)].join()}
      label={`审计日志，${active.title}`}
      rows={rows}
      columns={columns}
      loading={isPending && !onUpgrade}
      getRowId={(row) => row.id}
      rowLabel={(row) => `${row.event.type} by ${actorName(row.actor)}`}
      virtual={!actorId}
      persistentStatus={
        actorId && rows.length > 0
          ? `Showing ${rows.length.toLocaleString("en-US")}${canLoadMore ? "+" : ""} events`
          : undefined
      }
      loadMore={
        canLoadMore ? { loading: isFetchingNextPage, onClick: () => fetchNextPage() } : undefined
      }
      end={isPending || rows.length === 0 || actorId ? undefined : "End of logs"}
      empty={empty}
    />
  );

  return (
    <>
      {!actorId && storage?.volumeWarning && (
        <Alert tone="warn">
          <AlertDescription>
            您的审计日志量正在增长。为保持检索快速，请将日志流式传输至{" "}
            <a
              // v4-check-ignore hand-built-docs-link -- inline link on a product name inside an instructional sentence
              href="https://infisical.com/docs/documentation/platform/audit-log-streams/audit-log-streams"
              target="_blank"
              rel="noopener noreferrer"
            >
              外部目标
            </a>{" "}
            或使用{" "}
            <a
              // v4-check-ignore hand-built-docs-link -- inline link on a product name inside an instructional sentence
              href="https://infisical.com/docs/documentation/platform/audit-logs-clickhouse-setup"
              target="_blank"
              rel="noopener noreferrer"
            >
              ClickHouse 集成
            </a>
            .
          </AlertDescription>
        </Alert>
      )}
      {actorId ? (
        <Card variant="framed" title="审计日志" flush footerPlacement="frame" toolbar={filterBar}>
          {table}
        </Card>
      ) : (
        <>
          {filterBar}
          <Stack gap={12}>
            <Inline gap={16} align="center" justify="between">
              <Heading level={2} size="subsection">
                审计日志， {active.title}
              </Heading>
              {!error && !onUpgrade && (
                <Meta mono={false}>
                  {isPending
                    ? "正在加载事件"
                    : `正在显示 ${rows.length.toLocaleString("en-US")}${canLoadMore ? "+" : ""} 条事件`}
                </Meta>
              )}
            </Inline>
            {table}
          </Stack>
        </>
      )}
      <LogDetails log={opened} timezone={timezone} onClose={() => setOpened(null)} />
    </>
  );
};

export const AuditLogsTab = ({
  project,
  actorId
}: {
  project?: AuditLogsProject;
  actorId?: string;
}) => {
  const { organization } = useV4Session();
  const { data: plan } = useV4Adapter("auditLogs").usePlan(organization.id);
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const locked = Boolean(plan && !plan.auditLogs);
  const openGate = useCallback(
    () => openUpgradeGate({ intent: AuditLogsUpgradeIntent, paywallKey: "organization.logs" }),
    [openUpgradeGate]
  );
  useEffect(() => {
    if (locked) openGate();
  }, [locked, openGate]);
  return (
    <>
      <LogsTable project={project} actorId={actorId} onUpgrade={locked ? openGate : undefined} />
      {upgradeGate}
    </>
  );
};

const OrgAuditLogSettings = () => {
  const { organization } = useV4Session();
  const adapter = useV4Adapter("auditLogs");
  const { permission, isPending: permissionPending } = useOrgPermission();
  const { data: plan } = adapter.usePlan(organization.id);
  const { data: settings, isPending, error } = adapter.useOrgSettings(organization.id);
  const update = adapter.useUpdateOrgSettings();
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  if (
    !permissionPending &&
    !permission.can(OrgPermissionAuditLogsActions.Read, OrgPermissionSubjects.AuditLogs)
  )
    return (
      <AccessRestricted
        missing={[
          orgPermission(OrgPermissionAuditLogsActions.Read, OrgPermissionSubjects.AuditLogs)
        ]}
      />
    );
  let locked: string | undefined;
  if (!permission.can(OrgPermissionAuditLogsActions.Edit, OrgPermissionSubjects.AuditLogs))
    locked = "You need the Edit permission on Audit Logs to change these settings.";
  return (
    <>
      <EventClassesCard
        description="选择要记录的组织级事件。每个项目都有各自的设置。"
        settings={settings}
        isPending={isPending}
        error={error}
        locked={locked}
        upgradeBlocked={() => {
          if (!plan || plan.auditLogs) return false;
          openUpgradeGate({
            intent: {
              ...AuditLogsUpgradeIntent,
              description: "选择要记录的审计事件。"
            },
            paywallKey: "organization.audit-log-settings"
          });
          return true;
        }}
        onSave={(eventClasses) => update.mutateAsync({ eventClasses })}
      />
      {upgradeGate}
    </>
  );
};

const OrgAuditLogs = () => {
  const { permission, isPending } = useOrgPermission();
  if (
    !isPending &&
    !permission.can(OrgPermissionAuditLogsActions.Read, OrgPermissionSubjects.AuditLogs)
  )
    return (
      <AccessRestricted
        missing={[
          orgPermission(OrgPermissionAuditLogsActions.Read, OrgPermissionSubjects.AuditLogs)
        ]}
      />
    );
  return <AuditLogsTab />;
};

export const AuditLogsPage = () => {
  const scope = useOrgPageScope();
  const { selectedTab } = useSearch({ from: "/v4/organizations/$orgId/audit-logs" });
  const { orgId } = useParams({ from: "/v4/organizations/$orgId/audit-logs" });
  const navigate = useNavigate();
  const activeTab = tabs.some((tab) => tab.value === selectedTab) ? selectedTab : "audit-logs";
  return (
    <Stack gap={24}>
      <PageTitle title="审计日志" />
      <PageHeader
        scope={scope}
        title="审计日志"
        description="查看此组织中何人在何时执行了何种操作。"
        badges={
          <DocumentationLink
            href="https://infisical.com/docs/documentation/platform/audit-logs"
            subject="audit logs"
          />
        }
        tabs={
          <Tabs
            label="审计日志部分"
            value={activeTab}
            onValueChange={(next) =>
              navigate({
                to: v4Path("/organizations/$orgId/audit-logs"),
                params: { orgId },
                search: { selectedTab: next }
              })
            }
            tabs={tabs.map((tab) => ({ ...tab, content: null }))}
          />
        }
      />
      {activeTab === "audit-logs" && <OrgAuditLogs />}
      {activeTab === "streams" && <AuditLogStreamsTab />}
      {activeTab === "settings" && <OrgAuditLogSettings />}
    </Stack>
  );
};
