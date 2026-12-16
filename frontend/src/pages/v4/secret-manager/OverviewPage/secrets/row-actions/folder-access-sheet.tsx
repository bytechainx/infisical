import { type ReactNode, useRef, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { FilterBar, type FilterBarFilter } from "@infisical/cipher/patterns/filter-bar";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@infisical/cipher/ui/accordion";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Detail, DetailGroup, DetailLabel, DetailValue } from "@infisical/cipher/ui/detail";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { DurationInput } from "@infisical/cipher/ui/duration-input";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { FileTree, type FileTreeNode } from "@infisical/cipher/ui/file-tree";
import { Icon } from "@infisical/cipher/ui/icon";
import { Input } from "@infisical/cipher/ui/input";
import { MiddleTruncate } from "@infisical/cipher/ui/middle-truncate";
import { MultiStep } from "@infisical/cipher/ui/multi-step";
import { NoResultsState } from "@infisical/cipher/ui/no-results";
import { Popover, PopoverContent, PopoverTrigger } from "@infisical/cipher/ui/popover";
import { Separator } from "@infisical/cipher/ui/separator";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetSubheader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Switch } from "@infisical/cipher/ui/switch";
import { SmallText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { ShieldIcon } from "lucide-react";

import { SecretFolderRole } from "@app/hooks/api/folderAccess/types";
import { ms } from "@app/lib/fn/time";
import {
  formatExpirationTime,
  formatExpiryFull,
  isValidTemporaryRange
} from "@app/pages/secret-manager/OverviewPage/components/FolderAccessSheet/folder-access.utils";

import { NoExpiry } from "../../../../components/no-expiry";
import { Gate } from "../flows/shared";
import {
  type AccessMember,
  type AccessState,
  type FolderGrant,
  grantKey,
  memberKey
} from "./folder-access-state";

import styles from "./folder-actions.module.css";

type Actor = AccessMember & { access: FolderGrant | null; listed: boolean };
type Kind =
  | "admin"
  | "project-role"
  | "folder-grant"
  | "override"
  | "temporary"
  | "recursive"
  | "inherited";
type Filter = { types: AccessMember["type"][]; kinds: Kind[] };

const FOLDER_ROLE_TIERS = [
  {
    value: SecretFolderRole.List,
    label: "列表",
    description: "仅包含密钥和导入名称，不包含值。"
  },
  {
    value: SecretFolderRole.Read,
    label: "读取",
    description: "同时读取值并生成动态凭据。"
  },
  {
    value: SecretFolderRole.Edit,
    label: "编辑",
    description: "同时添加、编辑和删除密钥。"
  },
  {
    value: SecretFolderRole.Manage,
    label: "管理",
    description: "同时管理轮换、动态密钥和蜜罐令牌。"
  },
  {
    value: SecretFolderRole.FullAccess,
    label: "完全访问",
    description: "同时删除该文件夹并授予或撤销对它的访问权限。"
  }
];
const tierLabel = (tier: SecretFolderRole) =>
  FOLDER_ROLE_TIERS.find((option) => option.value === tier)?.label ?? tier;
const DEFAULT_TEMPORARY_RANGE = "1h";
const NO_ACCESS_SECTION = "no-access";
const TYPE_FIELD = "type";
const KIND_FIELD = "access";
const FILTER_FIELDS = [
  {
    key: TYPE_FIELD,
    label: "类型",
    type: "multi-select" as const,
    options: [
      { value: "user", label: "用户" },
      { value: "identity", label: "机器身份" }
    ]
  },
  {
    key: KIND_FIELD,
    label: "访问",
    type: "multi-select" as const,
    options: [
      { value: "admin", label: "管理员" },
      { value: "project-role", label: "项目角色" },
      { value: "folder-grant", label: "文件夹授权" },
      { value: "override", label: "覆盖项目角色" },
      { value: "temporary", label: "临时" },
      { value: "recursive", label: "应用于子文件夹" },
      { value: "inherited", label: "继承自父文件夹" }
    ]
  }
];
const filterOf = (filters: FilterBarFilter[]): Filter => {
  const valuesOf = (field: string) => filters.find((entry) => entry.field === field)?.values ?? [];
  return {
    types: valuesOf(TYPE_FIELD) as AccessMember["type"][],
    kinds: valuesOf(KIND_FIELD) as Kind[]
  };
};

const grantStateOf = (access: FolderGrant | null) => {
  if (!access?.isTemporary || !access.temporaryAccessEndTime) return "permanent" as const;
  return new Date(access.temporaryAccessEndTime).getTime() <= Date.now()
    ? ("expired" as const)
    : ("temporary" as const);
};
const kindsOf = (actor: Actor) => {
  const kinds: Kind[] = [];
  if (actor.isProjectAdmin) kinds.push("admin");
  else if (actor.access || actor.inheritedGrant) kinds.push("folder-grant");
  else kinds.push("project-role");
  if (actor.access && actor.roles.length > 0) kinds.push("override");
  if ((actor.access ?? actor.inheritedGrant)?.isTemporary) kinds.push("temporary");
  if (actor.access?.isPermissionRecursive) kinds.push("recursive");
  if (!actor.access && actor.inheritedGrant) kinds.push("inherited");
  return kinds;
};
const byName = (a: Actor, b: Actor) => a.name.localeCompare(b.name);
const byAdminThenName = (a: Actor, b: Actor) =>
  Number(b.isProjectAdmin) - Number(a.isProjectAdmin) || byName(a, b);

function TierOptions({
  activeTier,
  onSelectTier
}: {
  activeTier?: SecretFolderRole | null;
  onSelectTier: (tier: SecretFolderRole) => void;
}) {
  return FOLDER_ROLE_TIERS.map((tier) => (
    <DropdownMenuItem
      key={tier.value}
      description={tier.description}
      title={tier.description}
      onSelect={() => onSelectTier(tier.value)}
    >
      {tier.label}
      <span className={styles.tierCheck} data-active={activeTier === tier.value || undefined}>
        <Icon name="check" label={activeTier === tier.value ? "当前套餐层级" : undefined} />
      </span>
    </DropdownMenuItem>
  ));
}

function TierDropdown({
  activeTier,
  footerNote,
  temporaryLabel,
  onSelectTier,
  onEditTemporaryAccess,
  onRemove,
  removeLabel,
  removeVariant = "destructive"
}: {
  activeTier?: SecretFolderRole | null;
  footerNote?: string;
  temporaryLabel?: ReactNode;
  onSelectTier: (tier: SecretFolderRole) => void;
  onEditTemporaryAccess?: () => void;
  onRemove?: () => void;
  removeLabel?: string;
  removeVariant?: "default" | "destructive";
}) {
  if (!activeTier)
    return (
      <DropdownMenuContent align="end" className={styles.tierMenu}>
        <TierOptions onSelectTier={onSelectTier} />
        {footerNote && (
          <>
            <DropdownMenuSeparator />
            <p className={styles.menuNote}>{footerNote}</p>
          </>
        )}
      </DropdownMenuContent>
    );
  return (
    <DropdownMenuContent align="end">
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <Icon icon={ShieldIcon} />
          {tierLabel(activeTier)}
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className={styles.tierMenu}>
          <TierOptions activeTier={activeTier} onSelectTier={onSelectTier} />
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      {onEditTemporaryAccess && (
        <DropdownMenuItem onSelect={onEditTemporaryAccess}>
          <Icon name="clock" />
          {temporaryLabel}
        </DropdownMenuItem>
      )}
      {onRemove && (
        <DropdownMenuItem variant={removeVariant} onSelect={onRemove}>
          <Icon name="trash" />
          {removeLabel}
        </DropdownMenuItem>
      )}
    </DropdownMenuContent>
  );
}

function AccessValue({
  value,
  more = 0,
  scope,
  children
}: {
  value: string;
  more?: number;
  scope: string;
  children?: ReactNode;
}) {
  return (
    <span className={styles.accessValue}>
      <span className={styles.accessText}>
        <span className={styles.accessRole}>{value}</span>
        {more > 0 && <span className={styles.accessMore}>+{more}</span>}
        <span className={styles.accessScope}>, {scope}</span>
      </span>
      {children}
    </span>
  );
}

function ActorIdentity({ actor }: { actor: Actor }) {
  return (
    <div className={styles.actor}>
      <span className={styles.actorName}>{actor.name}</span>
      <span className={styles.actorSubtitle}>{actor.subtitle}</span>
    </div>
  );
}

function GrantRow({
  actor,
  footerNote,
  onSetTier,
  block
}: {
  actor: Actor;
  footerNote?: string;
  onSetTier: (tier: SecretFolderRole) => void;
  block?: string;
}) {
  return (
    <div className={styles.actorRow}>
      <ActorIdentity actor={actor} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button layout="trigger" variant="accent" size="sm" disabledReason={block}>
            授予访问权限
          </Button>
        </DropdownMenuTrigger>
        <TierDropdown footerNote={footerNote} onSelectTier={onSetTier} />
      </DropdownMenu>
    </div>
  );
}

type Review = {
  actor: Actor;
  tier: SecretFolderRole | null;
  editsDuration?: boolean;
  member?: Partial<AccessMember>;
};

function GrantValue({ access, isOverride }: { access: FolderGrant; isOverride: boolean }) {
  const remainingTime =
    access.isTemporary && access.temporaryAccessEndTime
      ? formatExpirationTime(access.temporaryAccessEndTime, Date.now())
      : null;
  return (
    <AccessValue value={tierLabel(access.permission)} scope="Folder">
      {isOverride && <Badge tone="outline">覆盖</Badge>}
      {remainingTime ? (
        <Tooltip
          content={`访问 ${formatExpiryFull(remainingTime.expiresAt)} 上的 ${remainingTime.isExpired ? "expired" : "expires"}`}
        >
          <span className={styles.badgeSlot}>
            <Badge tone={remainingTime.isExpired ? "bad" : "outline"}>
              <Icon name="clock" />
              {remainingTime.isExpired ? "已过期" : remainingTime.value}
            </Badge>
          </span>
        </Tooltip>
      ) : (
        <NoExpiry />
      )}
    </AccessValue>
  );
}

function TemporaryAccessLabel({ access }: { access: FolderGrant }) {
  if (!access.isTemporary || !access.temporaryAccessEndTime) return "Add temporary access";
  const remainingTime = formatExpirationTime(access.temporaryAccessEndTime, Date.now());
  return (
    <span className={styles.menuSplit}>
      编辑临时访问权限
      <span className={styles.menuMeta}>
        {remainingTime.isExpired ? "已过期" : `剩余 ${remainingTime.value}`}
      </span>
    </span>
  );
}

const removeLabelOf = (grantState: ReturnType<typeof grantStateOf>, isOverride: boolean) =>
  ({
    expired: "Clear expired access",
    temporary: isOverride ? "End temporary override" : "End temporary access",
    permanent: isOverride ? "Remove access override" : "Remove folder access"
  })[grantState];

function AccessRow({
  actor,
  onReview,
  block
}: {
  actor: Actor;
  onReview: (review: Omit<Review, "actor">) => void;
  block?: string;
}) {
  const { access } = actor;
  const firstName = actor.name.split(" ")[0];
  const roleNames = actor.roles.join(", ");
  const isOverride = Boolean(access && actor.roles.length > 0);
  const grantState = grantStateOf(access);

  if (actor.isProjectAdmin)
    return (
      <div className={styles.actorRow}>
        <ActorIdentity actor={actor} />
        <Button
          layout="trigger"
          variant="ghost"
          size="sm"
          disabledReason="Admins have full access to every folder"
        >
          <AccessValue value="Full access" scope="Admin" />
        </Button>
      </div>
    );

  return (
    <div className={styles.actorRow}>
      <ActorIdentity actor={actor} />
      <Gate reason={block}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild disabled={Boolean(block)}>
            {access ? (
              <Button layout="trigger" variant="ghost" size="sm">
                <GrantValue access={access} isOverride={isOverride} />
              </Button>
            ) : (
              <Button layout="trigger" variant="ghost" size="sm" title={roleNames || undefined}>
                <AccessValue
                  value={actor.roles[0] ?? "Role"}
                  more={actor.roles.length - 1}
                  scope="Project"
                />
              </Button>
            )}
          </DropdownMenuTrigger>
          <TierDropdown
            activeTier={access?.permission ?? null}
            footerNote={
              access
                ? undefined
                : `Choosing a tier overrides ${firstName}'s project role in this folder.`
            }
            temporaryLabel={access && <TemporaryAccessLabel access={access} />}
            onSelectTier={(tier) => onReview({ tier })}
            onEditTemporaryAccess={
              access ? () => onReview({ tier: access.permission, editsDuration: true }) : undefined
            }
            onRemove={access ? () => onReview({ tier: null }) : undefined}
            removeLabel={removeLabelOf(grantState, isOverride)}
            removeVariant={grantState === "expired" || isOverride ? "default" : "destructive"}
          />
        </DropdownMenu>
      </Gate>
    </div>
  );
}

const RANGE_ERROR = "Enter a duration such as 30m, 4h or 1d.";
const FULL_ACCESS_TEMPORARY =
  "Full access can't be temporary because its holder can grant lasting access. Use Manage instead.";

const projectRoleOf = (actor: Actor) => `Project role: ${actor.roles.join(", ")}`;

const currentAccessOf = (actor: Actor) => {
  if (actor.access) {
    const tier = `${tierLabel(actor.access.permission)} on this folder`;
    return grantStateOf(actor.access) === "expired" ? `${tier}, expired` : tier;
  }
  if (!actor.inProject) return "Not in this project";
  if (actor.roles.length) return projectRoleOf(actor);
  return "No access";
};

const removalCopy = (actor: Actor, folderPath: string) => {
  const isOverride = actor.roles.length > 0;
  const roleNames = actor.roles.join(", ");
  const grantState = grantStateOf(actor.access);
  const expiry = actor.access?.temporaryAccessEndTime
    ? formatExpiryFull(new Date(actor.access.temporaryAccessEndTime))
    : null;
  const name = <span className={styles.strong}>{actor.name}</span>;
  const path = <span className={styles.code}>{folderPath}</span>;
  const noun = isOverride ? "override" : "access";
  const nextAccess = isOverride ? projectRoleOf(actor) : "No access";
  const otherwise = grantState === "temporary" && expiry && (
    <> 否则它将于 {expiry}.</>
  );
  if (grantState === "expired")
    return {
      title: "清除已过期访问权限",
      nextAccess,
      completeVariant: "accent" as const,
      description: <>此授权过期于 {expiry}。清除该项不会更改其访问权限。</>
    };
  const title = grantState === "temporary" ? `End temporary ${noun}` : undefined;
  if (isOverride)
    return {
      title: title ?? "移除访问权限覆盖",
      nextAccess,
      completeVariant: "accent" as const,
      description: (
        <>
          {name} 回退到其 <span className={styles.strong}>{roleNames}</span> 项目角色位于 {path}，这可能会扩大或缩小其访问权限。{otherwise}
        </>
      )
    };
  return {
    title: title ?? "移除文件夹访问权限",
    nextAccess,
    completeVariant: "destructive" as const,
    description: (
      <>
        {name} 失去以下访问权限： {path}。没有任何项目角色授予其访问此文件夹的权限。
        {otherwise}
      </>
    )
  };
};

const grantCopy = (actor: Actor, tier: SecretFolderRole) => {
  let description: ReactNode = null;
  if (!actor.inProject)
    description = `Also adds ${actor.name.split(" ")[0]} to this project with the No Access role.`;
  else if (actor.roles.length)
    description = (
      <>
        {tierLabel(tier)} 覆盖其{" "}
        <span className={styles.strong}>{actor.roles.join(", ")}</span> 在此文件夹中的项目角色。
      </>
    );
  return {
    title: actor.access ? "更改文件夹访问权限" : "授予文件夹访问权限",
    nextAccess: `${tierLabel(tier)} on this folder`,
    completeVariant: "accent" as const,
    description
  };
};

const temporaryGrant = (
  permission: SecretFolderRole,
  range: string,
  keptEndTime: string | null
): FolderGrant => ({
  permission,
  isTemporary: true,
  temporaryRange: range,
  temporaryAccessEndTime: keptEndTime ?? new Date(Date.now() + Number(ms(range))).toISOString()
});

const reviewStateOf = (
  { actor, tier, editsDuration }: Review,
  folderPath: string,
  isTemporary: boolean,
  range: string
) => {
  const { access } = actor;
  const restartsClock =
    Boolean(editsDuration) ||
    grantStateOf(access) !== "temporary" ||
    range !== access?.temporaryRange;
  const rangeError = isTemporary && !isValidTemporaryRange(range) ? RANGE_ERROR : undefined;
  const copy = tier ? grantCopy(actor, tier) : removalCopy(actor, folderPath);
  const nextGrant = (): FolderGrant | null => {
    if (!tier) return null;
    if (!isTemporary)
      return {
        permission: tier,
        isTemporary: false,
        temporaryRange: null,
        temporaryAccessEndTime: null
      };
    return temporaryGrant(
      tier,
      range,
      restartsClock ? null : (access?.temporaryAccessEndTime ?? null)
    );
  };
  return {
    isUnchanged:
      tier === access?.permission &&
      isTemporary === Boolean(access?.isTemporary) &&
      (!isTemporary || !restartsClock),
    rangeError,
    temporaryError:
      isTemporary && tier === SecretFolderRole.FullAccess ? FULL_ACCESS_TEMPORARY : undefined,
    copy,
    nextAccess:
      tier && isTemporary && !rangeError ? `${copy.nextAccess} for ${range}` : copy.nextAccess,
    nextGrant
  };
};

function ReviewAccessDialog({
  review,
  open,
  folderPath,
  environmentName,
  onOpenChange,
  onConfirm
}: {
  review: Review;
  open: boolean;
  folderPath: string;
  environmentName: string;
  onOpenChange: (open: boolean) => void;
  onConfirm: (grant: FolderGrant | null) => Promise<boolean>;
}) {
  const { actor, tier, editsDuration } = review;
  const { access } = actor;
  const initialTemporary = Boolean(editsDuration || (tier && access?.isTemporary));
  const initialRange = access?.temporaryRange || DEFAULT_TEMPORARY_RANGE;
  const [isTemporary, setIsTemporary] = useState(initialTemporary);
  const [range, setRange] = useState(initialRange);
  const completed = useRef(false);
  const guard = useDiscardChangesGuard({
    isDirty: isTemporary !== initialTemporary || range !== initialRange,
    onDiscard: () => onOpenChange(false)
  });
  const { isUnchanged, rangeError, temporaryError, copy, nextAccess, nextGrant } = reviewStateOf(
    review,
    folderPath,
    isTemporary,
    range
  );

  return (
    <>
      <MultiStep
        variant="dialog"
        completeVariant="accent"
        open={open}
        onOpenChange={(next) => {
          if (next || completed.current) {
            onOpenChange(next);
            return;
          }
          guard.requestDiscard();
        }}
        title={copy.title}
        completeLabel="Confirm"
        onComplete={async () => {
          if (rangeError || temporaryError) return false;
          completed.current = await onConfirm(nextGrant());
          return completed.current;
        }}
        steps={[
          {
            title: "审核",
            disabledReason: isUnchanged ? "Nothing to change" : undefined,
            completeVariant: copy.completeVariant,
            content: (
              <div className={styles.review}>
                <DetailGroup>
                  <Detail>
                    <DetailLabel>{actor.type === "user" ? "用户" : "机器身份"}</DetailLabel>
                    <DetailValue>
                      {actor.type === "user" ? <ActorIdentity actor={actor} /> : actor.name}
                    </DetailValue>
                  </Detail>
                  <Detail>
                    <DetailLabel>文件夹</DetailLabel>
                    <DetailValue>
                      <span className={styles.reviewPath}>
                        {environmentName}
                        <MiddleTruncate mono text={folderPath} />
                      </span>
                    </DetailValue>
                  </Detail>
                  <Detail>
                    <DetailLabel>当前访问权限</DetailLabel>
                    <DetailValue>{currentAccessOf(actor)}</DetailValue>
                  </Detail>
                  <Detail>
                    <DetailLabel>新增访问权限</DetailLabel>
                    <DetailValue>{nextAccess}</DetailValue>
                  </Detail>
                </DetailGroup>
                {copy.description && <SmallText muted>{copy.description}</SmallText>}
                {tier && (
                  <div className={styles.stackTight}>
                    <Switch
                      layout="row"
                      label="临时访问"
                      checked={isTemporary}
                      onCheckedChange={setIsTemporary}
                    />
                    {isTemporary && (
                      <Field
                        label="时长"
                        description="确认后开始。"
                        error={rangeError ?? temporaryError}
                      >
                        <DurationInput
                          value={range}
                          invalid={Boolean(rangeError ?? temporaryError)}
                          placeholder="1"
                          onChange={setRange}
                        />
                      </Field>
                    )}
                  </div>
                )}
              </div>
            )
          }
        ]}
      />
      <DiscardChangesAlertDialog
        {...guard.discardDialogProps}
        description="您设置的临时访问权限将会丢失。"
      />
    </>
  );
}

const toFolderTree = (paths: readonly string[]): FileTreeNode[] => {
  const childrenOf = new Map<string, string[]>();
  [...new Set(["/", ...paths])].sort().forEach((path) => {
    const segments = path.split("/").filter(Boolean);
    segments.forEach((_, index) => {
      const parent = `/${segments.slice(0, index).join("/")}`;
      const id = `/${segments.slice(0, index + 1).join("/")}`;
      const siblings = childrenOf.get(parent) ?? [];
      if (!siblings.includes(id)) childrenOf.set(parent, [...siblings, id]);
    });
  });
  const nodeFor = (id: string, name: string): FileTreeNode => {
    const children = childrenOf.get(id);
    return {
      id,
      name,
      type: "folder",
      children: children?.map((child) => nodeFor(child, child.split("/").at(-1) ?? child))
    };
  };
  return [{ ...nodeFor("/", "Root"), icon: "home" }];
};

const ancestorsOf = (path: string) => {
  const segments = path.split("/").filter(Boolean);
  return [
    "/",
    ...segments.slice(0, -1).map((_, index) => `/${segments.slice(0, index + 1).join("/")}`)
  ];
};

// Temporary until Cipher ships a TreeSelect.
function FolderScopePicker({
  value,
  paths,
  onChange
}: {
  value: string;
  paths: readonly string[];
  onChange: (path: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          layout="trigger"
          variant="outline"
          size="sm"
          icon="folder"
          aria-label={`文件夹：${value}`}
          className={styles.scopePath}
        >
          <MiddleTruncate mono text={value} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" surface="menu" className={styles.scopeTree}>
        <FileTree
          label="文件夹"
          items={toFolderTree(paths)}
          size="sm"
          selectable="folders"
          truncate="middle"
          maxHeight={320}
          selected={value}
          defaultExpanded={ancestorsOf(value)}
          onSelect={(path) => {
            onChange(path);
            setIsOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

function SectionLabel({ title, count }: { title: string; count: number }) {
  return (
    <div className={styles.sectionLabel}>
      {title}
      <span className={styles.sectionCount}>{count}</span>
    </div>
  );
}

function NoAccessSection({
  candidates,
  orgCandidates,
  value,
  onValueChange,
  onReview,
  block
}: {
  candidates: Actor[];
  orgCandidates: Actor[];
  value: string;
  onValueChange: (value: string) => void;
  onReview: (actor: Actor, review: Omit<Review, "actor">) => void;
  block?: string;
}) {
  return (
    <Accordion type="single" collapsible value={value} onValueChange={onValueChange}>
      <AccordionItem value={NO_ACCESS_SECTION}>
        <AccordionTrigger>
          <span className={styles.noAccessTrigger}>
            无访问权限
            <Separator className={styles.grow} />
          </span>
        </AccordionTrigger>
        <AccordionContent>
          <div className={styles.accessBody}>
            {candidates.length > 0 && (
              <section className={styles.section}>
                <SectionLabel title="在项目中" count={candidates.length} />
                {candidates.map((actor) => (
                  <GrantRow
                    key={memberKey(actor)}
                    actor={actor}
                    onSetTier={(tier) => onReview(actor, { tier })}
                    block={block}
                  />
                ))}
              </section>
            )}
            {orgCandidates.length > 0 && (
              <section className={styles.section}>
                <SectionLabel
                  title="在组织中，但不在项目中"
                  count={orgCandidates.length}
                />
                {orgCandidates.map((actor) => (
                  <GrantRow
                    key={memberKey(actor)}
                    actor={actor}
                    footerNote={`Also adds ${actor.name.split(" ")[0]} to this project with the No Access role.`}
                    onSetTier={(tier) =>
                      onReview(actor, {
                        tier,
                        member: { inProject: true, roles: ["No Access"] }
                      })
                    }
                    block={block}
                  />
                ))}
              </section>
            )}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

const rosterOf = (
  state: AccessState,
  grants: Record<string, FolderGrant>,
  query: string,
  filter: Filter
) => {
  const wantedKinds = new Set(filter.kinds);
  const showsNoAccess = !filter.kinds.length;
  const matchesQuery = (member: AccessMember) =>
    !query || [member.name, member.subtitle].some((value) => value.toLowerCase().includes(query));
  const wantsType = (type: AccessMember["type"]) =>
    !filter.types.length || filter.types.includes(type);
  const toActor = (member: AccessMember): Actor => {
    const access = grants[memberKey(member)] ?? null;
    const listed = member.isProjectAdmin || Boolean(access) || member.hasAccess;
    return { ...member, access, listed };
  };
  const projectMembers = state.members.filter((member) => member.inProject);
  const roster = projectMembers.filter(matchesQuery).map(toActor);
  return {
    rosterCount: projectMembers.length,
    actors: roster
      .filter(
        (actor) =>
          actor.listed &&
          wantsType(actor.type) &&
          (showsNoAccess || kindsOf(actor).some((kind) => wantedKinds.has(kind)))
      )
      .sort(byAdminThenName),
    candidates: showsNoAccess
      ? roster.filter((actor) => !actor.listed && wantsType(actor.type)).sort(byAdminThenName)
      : [],
    orgCandidates: showsNoAccess
      ? state.members
          .filter((member) => !member.inProject && matchesQuery(member) && wantsType(member.type))
          .map(toActor)
          .sort(byName)
      : []
  };
};

const emptyStateOf = (rosterCount: number, manageBlock?: string) => {
  if (manageBlock) return { title: "访问受限", description: `${manageBlock}.` };
  if (rosterCount === 0) return { title: "暂无项目成员" };
  return {
    title: "无权访问此页面",
    description: "请从“无访问权限”部分授予访问权限，或查看其他页面。"
  };
};

const successMessage = (actor: Actor, grant: FolderGrant | null) => {
  if (!grant) return `Removed ${actor.name}'s folder access`;
  const tier = tierLabel(grant.permission);
  if (!actor.access) return `Granted ${actor.name} ${tier} access to this folder`;
  if (grant.permission !== actor.access.permission)
    return `Updated ${actor.name} to ${tier} on this folder`;
  if (grant.isTemporary)
    return `${actor.name}'s folder access now expires in ${grant.temporaryRange}`;
  return `Removed the expiration on ${actor.name}'s folder access`;
};

export function FolderAccessSheet({
  open,
  state,
  environmentSlug,
  environmentName,
  environments,
  folderPath,
  folderPaths,
  onEnvironmentChange,
  onFolderPathChange,
  onOpenChange,
  onChange,
  onSuccess,
  manageBlock
}: {
  open: boolean;
  state: AccessState;
  environmentSlug: string;
  environmentName: string;
  environments: { value: string; label: string }[];
  folderPath: string;
  folderPaths: readonly string[];
  onEnvironmentChange: (environment: string) => void;
  onFolderPathChange: (path: string) => void;
  onOpenChange: (open: boolean) => void;
  onChange: (update: (current: AccessState) => AccessState) => Promise<unknown> | void;
  onSuccess: (title: string) => void;
  manageBlock?: string;
}) {
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<FilterBarFilter[]>([]);
  const filter = filterOf(filters);
  const [noAccessSection, setNoAccessSection] = useState("");
  const [review, setReview] = useState<Review | null>(null);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [reviewSession, setReviewSession] = useState(0);
  const key = grantKey(environmentSlug, folderPath);
  const isSearching = Boolean(search.trim());
  const isFiltering = Boolean(filter.types.length || filter.kinds.length);
  const showsNoAccess = !filter.kinds.length;
  const { rosterCount, actors, candidates, orgCandidates } = rosterOf(
    state,
    state.grants[key] ?? {},
    search.trim().toLowerCase(),
    filter
  );

  const emptyState = emptyStateOf(rosterCount, manageBlock);

  const writeGrant = (actor: Actor, grant: FolderGrant | null, member?: Partial<AccessMember>) =>
    onChange((current) => {
      const next = { ...(current.grants[key] ?? {}) };
      if (grant) next[memberKey(actor)] = grant;
      else delete next[memberKey(actor)];
      return {
        members: member
          ? current.members.map((entry) =>
              memberKey(entry) === memberKey(actor) ? { ...entry, ...member } : entry
            )
          : current.members,
        grants: { ...current.grants, [key]: next }
      };
    });

  const confirmReview = async ({ actor, member }: Review, grant: FolderGrant | null) => {
    try {
      await writeGrant(actor, grant, member);
    } catch {
      return false;
    }
    onSuccess(successMessage(actor, grant));
    return true;
  };

  const openReview = (actor: Actor, next: Omit<Review, "actor">) => {
    setReview({ actor, ...next });
    setReviewSession((current) => current + 1);
    setIsReviewOpen(true);
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          className={styles.accessSheet}
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <SheetHeader>
            <SheetTitle>管理权限</SheetTitle>
          </SheetHeader>
          <SheetSubheader className={styles.crumbs}>
            <Combobox
              width="sm"
              icon="layers"
              label="环境"
              value={environmentSlug}
              options={environments}
              onValueChange={onEnvironmentChange}
            />
            <FolderScopePicker
              value={folderPath}
              paths={folderPaths}
              onChange={onFolderPathChange}
            />
          </SheetSubheader>
          <SheetBody>
            <div className={styles.accessBody}>
              <FilterBar
                label="访问筛选器"
                editor="batched"
                fields={FILTER_FIELDS}
                value={filters}
                onChange={setFilters}
                search={
                  <Input
                    icon="search"
                    aria-label="搜索用户和机器身份"
                    placeholder="搜索用户和机器身份..."
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      if (event.target.value.trim()) setNoAccessSection(NO_ACCESS_SECTION);
                    }}
                    trailing={
                      search ? (
                        <Button
                          variant="ghost"
                          size="icon-xs"
                          iconOnly
                          icon="x"
                          onClick={() => setSearch("")}
                        >
                          清除搜索
                        </Button>
                      ) : undefined
                    }
                  />
                }
              />

              {!actors.length && !isSearching && isFiltering && rosterCount > 0 && !manageBlock && (
                <NoResultsState filters onClear={() => setFilters([])} />
              )}
              {!actors.length &&
                !isSearching &&
                !(isFiltering && rosterCount > 0 && !manageBlock) && (
                  <EmptyState
                    icon="user"
                    title={emptyState.title}
                    description={emptyState.description}
                  />
                )}
              {isSearching && !actors.length && !candidates.length && !orgCandidates.length && (
                <NoResultsState
                  filters={isFiltering}
                  onClear={() => {
                    setSearch("");
                    setFilters([]);
                  }}
                />
              )}

              {actors.length > 0 && (
                <section className={styles.section}>
                  {actors.map((actor) => (
                    <AccessRow
                      key={memberKey(actor)}
                      actor={actor}
                      onReview={(next) => openReview(actor, next)}
                      block={manageBlock}
                    />
                  ))}
                </section>
              )}

              {showsNoAccess && candidates.length + orgCandidates.length > 0 && (
                <NoAccessSection
                  candidates={candidates}
                  orgCandidates={orgCandidates}
                  value={noAccessSection}
                  onValueChange={setNoAccessSection}
                  onReview={openReview}
                  block={manageBlock}
                />
              )}
            </div>
          </SheetBody>
          <SheetFooter className={styles.footerNote}>
            <SmallText muted>更改会自动保存</SmallText>
          </SheetFooter>
        </SheetContent>
      </Sheet>
      {review && (
        <ReviewAccessDialog
          key={reviewSession}
          review={review}
          open={isReviewOpen}
          folderPath={folderPath}
          environmentName={environmentName}
          onOpenChange={setIsReviewOpen}
          onConfirm={(grant) => confirmReview(review, grant)}
        />
      )}
    </>
  );
}
