import { useRef, useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { Alert, AlertDescription } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  DiscardChangesAlertDialog
} from "@infisical/cipher/ui/alert-dialog";
import { Badge, type BadgeTone } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Inline } from "@infisical/cipher/ui/layout";
import { MultiStep } from "@infisical/cipher/ui/multi-step";
import { SecretValue } from "@infisical/cipher/ui/sensitive-editor";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@infisical/cipher/ui/table";
import { SmallText } from "@infisical/cipher/ui/text";
import { Tooltip } from "@infisical/cipher/ui/tooltip";
import { format, formatDistanceToNow } from "date-fns";
import { ActivityIcon, BanIcon, MapPinIcon, RotateCcwIcon } from "lucide-react";

import {
  ProjectPermissionHoneyTokenActions,
  ProjectPermissionSub
} from "@app/context/ProjectPermissionContext/types";
import { AlertResourceType } from "@app/hooks/api/alerts/types";

import { useV4Adapter } from "../../../../data/adapters";
import type { Resource } from "../../secrets-model";
import {
  DEFAULT_MAPPING,
  HONEY_TOKEN_DOCS_URL,
  HONEY_TOKEN_STEP_FIELDS,
  HONEY_TOKEN_STEPS,
  HoneyTokenAlertFields,
  HoneyTokenDetailsFields,
  HoneyTokenMappingFields,
  honeyTokenSchema,
  useHoneyTokenAlert
} from "../flows/create-honey-token-flow";
import { ProviderLogo } from "../flows/provider-logo";
import { environmentLabel, Gate } from "../flows/shared";
import {
  HONEY_TOKEN_TRIGGER_ALERT,
  type TSavedFailureAlert,
  toSavedFailureAlert
} from "../secret-sync/failure-alert";
import { useManagedBlock } from "./permissions";
import type { RowActionHostProps } from "./types";

import styles from "./honey-token-actions.module.css";

type HoneyBlocks = { credentials?: string; edit?: string; reset?: string; revoke?: string };

type HoneyToken = Extract<Resource, { kind: "honey" }>;

const EDIT_STEPS = HONEY_TOKEN_STEPS.slice(1);
const EDIT_STEP_FIELDS = HONEY_TOKEN_STEP_FIELDS.slice(1);
const CREDENTIAL_FIELDS = [
  { key: "accessKeyId", label: "访问密钥 ID" },
  { key: "secretAccessKey", label: "密钥访问密钥" }
] as const;
const STATUS: Record<HoneyToken["status"], { label: string; tone: BadgeTone }> = {
  active: { label: "启用", tone: "ok" },
  triggered: { label: "已触发", tone: "bad" },
  revoked: { label: "已撤销", tone: "soft" }
};

const isDecoyOf = (token: HoneyToken) => (resource: Resource) =>
  resource.kind === "secret" &&
  Boolean(resource.honeyToken) &&
  resource.project === token.project &&
  resource.environment === token.environment &&
  resource.path === token.path &&
  token.mappedKeys.includes(resource.name);

type EditHoneyTokenProps = {
  token: HoneyToken;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (
    value: Pick<HoneyToken, "name" | "description" | "mappedKeys" | "triggerAlertUpdate">
  ) => void;
  block?: string;
};

function EditHoneyTokenSheet({
  token,
  open,
  onOpenChange,
  onSave,
  block,
  triggerAlert,
  triggerAlertUnavailable
}: EditHoneyTokenProps & {
  triggerAlert?: TSavedFailureAlert;
  triggerAlertUnavailable: boolean;
}) {
  const [savedAlert] = useState(triggerAlert);
  const alert = useHoneyTokenAlert({
    projectId: token.project,
    environment: token.environment,
    secretPath: token.path,
    saved: savedAlert,
    unavailable: triggerAlertUnavailable,
    enabledByDefault: false
  });
  const [draft, setDraft] = useState({
    name: token.name,
    description: token.description,
    secretsMapping: {
      accessKeyId: token.mappedKeys[0] ?? DEFAULT_MAPPING.accessKeyId,
      secretAccessKey: token.mappedKeys[1] ?? DEFAULT_MAPPING.secretAccessKey
    }
  });
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const saved = useRef(false);
  const closing = useRef(false);
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty:
      draft.name !== token.name ||
      draft.description !== token.description ||
      draft.secretsMapping.accessKeyId !== (token.mappedKeys[0] ?? DEFAULT_MAPPING.accessKeyId) ||
      draft.secretsMapping.secretAccessKey !==
        (token.mappedKeys[1] ?? DEFAULT_MAPPING.secretAccessKey) ||
      alert.isDirty,
    onDiscard: () => onOpenChange(false)
  });
  const validate = (index: number) => {
    const parsed = honeyTokenSchema.safeParse({ ...draft, environment: token.environment });
    const issues: Record<string, string> = {};
    if (!parsed.success)
      parsed.error.issues.forEach((issue) => {
        const key = issue.path.join(".");
        if (EDIT_STEP_FIELDS[index].includes(String(issue.path[0])) && !issues[key])
          issues[key] = issue.message;
      });
    setErrors(issues);
    return Object.keys(issues).length === 0;
  };
  const fields = (key: (typeof EDIT_STEPS)[number]["key"]) => {
    if (key === "alerts")
      return (
        <HoneyTokenAlertFields
          alert={alert}
          projectId={token.project}
          resourceId={token.id}
          saved={savedAlert}
          unavailable={triggerAlertUnavailable}
        />
      );
    return key === "mapping" ? (
      <HoneyTokenMappingFields
        mapping={draft.secretsMapping}
        errors={errors}
        onChange={(secretsMapping) => {
          setDraft((value) => ({ ...value, secretsMapping }));
          setErrors({});
        }}
      />
    ) : (
      <HoneyTokenDetailsFields
        name={draft.name}
        description={draft.description}
        errors={errors}
        onChange={(value) => {
          setDraft((currentDraft) => ({ ...currentDraft, ...value }));
          if (value.name !== undefined) setErrors({});
        }}
      />
    );
  };
  return (
    <>
      <MultiStep
        variant="sheet"
        completeVariant="accent"
        layout="aside"
        open={open}
        onCancel={() => {
          closing.current = true;
        }}
        onOpenChange={(next) => {
          closing.current = false;
          if (next) return;
          if (saved.current) onOpenChange(false);
          else requestDiscard();
        }}
        step={step}
        onStepChange={(next) => {
          if (closing.current) return;
          setErrors({});
          setStep(next);
        }}
        media={<ProviderLogo image="Amazon Web Services.png" size={32} />}
        title="编辑 AWS 蜜罐令牌"
        badges={<DocumentationLink href={HONEY_TOKEN_DOCS_URL} subject="honey tokens" />}
        completeLabel="Update honey token"
        onComplete={() => {
          saved.current = true;
          onSave({
            name: draft.name.trim(),
            description: draft.description.trim(),
            mappedKeys: [
              draft.secretsMapping.accessKeyId.trim(),
              draft.secretsMapping.secretAccessKey.trim()
            ],
            triggerAlertUpdate: alert.canManage ? { saved: savedAlert, ...alert.draft } : undefined
          });
        }}
        steps={EDIT_STEPS.map((entry, index) => ({
          title: entry.name,
          heading: entry.title,
          validate: entry.key === "alerts" ? alert.validate : () => validate(index),
          disabledReason: index === EDIT_STEPS.length - 1 ? block : undefined,
          content: fields(entry.key)
        }))}
      />
      <DiscardChangesAlertDialog {...discardDialogProps} />
    </>
  );
}

function EditHoneyTokenFlow(props: EditHoneyTokenProps) {
  const alerts = useV4Adapter("certManagerSettings").useAlerts({
    resourceType: AlertResourceType.HoneyToken,
    resourceId: props.token.id,
    projectId: props.token.project
  });
  if (alerts.isPending) return null;
  return (
    <EditHoneyTokenSheet
      {...props}
      triggerAlert={toSavedFailureAlert(alerts.data, HONEY_TOKEN_TRIGGER_ALERT)}
      triggerAlertUnavailable={Boolean(alerts.error)}
    />
  );
}

function RevokeHoneyTokenDialog({
  token,
  open,
  onOpenChange,
  onRevoke,
  block
}: {
  token: HoneyToken;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRevoke: () => void;
  block?: string;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className={styles.wideDialog} confirmText="撤销">
        <AlertDialogHeader>
          <AlertDialogTitle>{`确定要撤销 ${token.name} 吗？`}</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <Alert tone="bad">
              <AlertDescription>
                吊销 AWS IAM 凭证并从此环境中移除诱饵密钥。相关记录及其事件将保留用于审计。
              </AlertDescription>
            </Alert>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <Gate reason={block}>
            <AlertDialogAction variant="destructive" disabled={Boolean(block)} onClick={onRevoke}>
              撤销
            </AlertDialogAction>
          </Gate>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function HoneyTokenEvents({ token }: { token: HoneyToken }) {
  const events = token.events ?? [];
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <span className={styles.muted}>
          <Icon icon={ActivityIcon} />
        </span>
        <p className={styles.sectionTitle}>事件</p>
        {events.length > 0 && <Badge tone="outline">{events.length}</Badge>}
      </div>
      {events.length === 0 ? (
        <EmptyState icon="inbox" title="尚未记录任何事件" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>时间戳</TableHead>
              <TableHead>操作</TableHead>
              <TableHead>区域</TableHead>
              <TableHead>IP 地址</TableHead>
              <TableHead>用户代理</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.map((event) => {
              const date = new Date(event.createdAt);
              return (
                <TableRow key={event.id}>
                  <TableCell className={styles.nowrap}>
                    <Tooltip content={format(date, "MMMM do, yyyy 'at' h:mm:ss a")}>
                      <span>{formatDistanceToNow(date, { addSuffix: true })}</span>
                    </Tooltip>
                  </TableCell>
                  <TableCell>
                    {event.eventName ? (
                      <Badge tone="outline">{event.eventName}</Badge>
                    ) : (
                      <span className={styles.muted}>无</span>
                    )}
                  </TableCell>
                  <TableCell className={styles.nowrap}>
                    {event.awsRegion ?? <span className={styles.muted}>无</span>}
                  </TableCell>
                  <TableCell className={styles.mono}>
                    {event.sourceIp ?? <span className={styles.muted}>无</span>}
                  </TableCell>
                  <TableCell>
                    {event.userAgent ? (
                      <span className={styles.agent} title={event.userAgent}>
                        {event.userAgent}
                      </span>
                    ) : (
                      <span className={styles.muted}>无</span>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </section>
  );
}

function HoneyTokenDetailsSheet({
  token,
  credentials,
  open,
  onOpenChange,
  onReset,
  onRevoke,
  blocks
}: {
  token: HoneyToken;
  credentials: Record<string, string | undefined>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReset: () => void;
  onRevoke: () => void;
  blocks: HoneyBlocks;
}) {
  const [confirm, setConfirm] = useState<"reset" | "revoke">();
  const isTriggered = token.status === "triggered";
  const isRevoked = token.status === "revoked";
  const created = new Date(token.createdAt);
  const openEvents = token.events?.length ?? 0;
  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className={styles.detailsSheet}>
          <SheetHeader>
            <div className={styles.titleRow}>
              <ProviderLogo image="Amazon Web Services.png" size={40} />
              <div className={styles.titleText}>
                <div className={styles.titleLine}>
                  <SheetTitle className={styles.truncate}>{token.name}</SheetTitle>
                  <Badge tone={STATUS[token.status].tone}>
                    {isTriggered && <Icon name="alert" />}
                    {STATUS[token.status].label}
                  </Badge>
                </div>
                <SmallText muted>{token.description || `${token.provider} 令牌`}</SmallText>
              </div>
            </div>
          </SheetHeader>
          <SheetBody>
            <div className={styles.body}>
              <div className={styles.facts}>
                <div className={styles.badges}>
                  <Tooltip content={format(created, "MMMM do, yyyy 'at' h:mm a")}>
                    <Badge tone="soft">
                      <Icon name="calendar" />
                      {`创建于 ${formatDistanceToNow(created, { addSuffix: true })}`}
                    </Badge>
                  </Tooltip>
                  <Badge tone="soft">
                    <Icon icon={MapPinIcon} />
                    {environmentLabel(token.environment)}
                    {token.path !== "/" && <span className={styles.mono}>{token.path}</span>}
                  </Badge>
                  <Badge tone="soft">
                    <Icon name="honey" />
                    {`${openEvents} 个未关闭事件${openEvents === 1 ? "" : "s"}`}
                  </Badge>
                  <Badge tone="soft">
                    <Icon name="clock" />
                    {`已生效 ${formatDistanceToNow(created)}`}
                  </Badge>
                </div>
                {isRevoked && (
                  <Alert tone="info" title="蜜罐令牌已吊销">
                    AWS IAM 凭据已被吊销，且诱饵密钥已移除。该记录及其事件将保留用于审计。
                  </Alert>
                )}
                {isTriggered && (
                  <Alert tone="warn" title="接下来如何处理？">
                    <p className={styles.paragraph}>
                      如果这是误报，请重置蜜罐令牌以使其重新恢复活跃状态。
                    </p>
                    <p className={styles.paragraph}>
                      若存在可疑活动，请遵循您的安全事件响应计划，轮换存储在其旁边的任何真实密钥，然后撤销并替换该蜜罐令牌。
                    </p>
                  </Alert>
                )}
              </div>
              {!isRevoked &&
                (CREDENTIAL_FIELDS.some((field) => credentials[field.key]) ? (
                  <div className={styles.credentials}>
                    {CREDENTIAL_FIELDS.map(({ key, label }) => {
                      const value = credentials[key];
                      return (
                        value && (
                          <Field key={key} label={label}>
                            <SecretValue value={value} label={label} />
                          </Field>
                        )
                      );
                    })}
                  </div>
                ) : (
                  <SmallText muted>{blocks.credentials ?? "暂无可用凭据。"}</SmallText>
                ))}
              <HoneyTokenEvents token={token} />
            </div>
          </SheetBody>
          {!isRevoked && (
            <SheetFooter>
              <Inline justify="between">
                <span>
                  {isTriggered && (
                    <Button
                      variant="outline"
                      disabledReason={blocks.reset}
                      onClick={() => setConfirm("reset")}
                    >
                      <Icon icon={RotateCcwIcon} />
                      重置
                    </Button>
                  )}
                </span>
                <Button
                  variant="destructive"
                  disabledReason={blocks.revoke}
                  onClick={() => setConfirm("revoke")}
                >
                  <Icon icon={BanIcon} />
                  撤销
                </Button>
              </Inline>
            </SheetFooter>
          )}
        </SheetContent>
      </Sheet>
      <AlertDialog
        open={confirm === "reset"}
        onOpenChange={(next) => {
          if (!next) setConfirm(undefined);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogMedia>
              <Icon icon={RotateCcwIcon} size={20} />
            </AlertDialogMedia>
            <AlertDialogTitle>{`确定要重置 ${token.name} 吗？`}</AlertDialogTitle>
            <AlertDialogDescription>
              将状态重置为活跃并隐藏历史事件，使其可以再次触发。凭据保持不变。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <Gate reason={blocks.reset}>
              <AlertDialogAction disabled={Boolean(blocks.reset)} onClick={onReset}>
                重置
              </AlertDialogAction>
            </Gate>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <RevokeHoneyTokenDialog
        token={token}
        open={confirm === "revoke"}
        onOpenChange={(next) => {
          if (!next) setConfirm(undefined);
        }}
        onRevoke={() => {
          setConfirm(undefined);
          onRevoke();
        }}
        block={blocks.revoke}
      />
    </>
  );
}

export function HoneyTokenActions({
  action,
  onClose,
  scope,
  resources,
  onApply
}: RowActionHostProps<"honey">) {
  const [shown, setShown] = useState(action);
  const [session, setSession] = useState(0);
  if (action && action !== shown) {
    setShown(action);
    setSession(session + 1);
  }
  const blockFor = useManagedBlock(scope.project);
  const honeyBlock = (honeyAction: ProjectPermissionHoneyTokenActions, verb: string) =>
    shown
      ? blockFor(
          ProjectPermissionSub.HoneyTokens,
          honeyAction,
          { environment: shown.entry.environment, secretPath: shown.entry.path },
          verb
        )
      : undefined;
  const blocks: HoneyBlocks = {
    credentials: honeyBlock(
      ProjectPermissionHoneyTokenActions.ReadCredentials,
      "view this honey token's credentials"
    ),
    edit: honeyBlock(ProjectPermissionHoneyTokenActions.Edit, "edit this honey token"),
    reset: honeyBlock(ProjectPermissionHoneyTokenActions.Reset, "reset this honey token"),
    revoke: honeyBlock(ProjectPermissionHoneyTokenActions.Revoke, "revoke this honey token")
  };
  const { data: loadedCredentials } = useV4Adapter("secrets").useHoneyTokenCredentials({
    honeyTokenId: shown?.entry.id ?? "",
    projectId: scope.project,
    enabled: action?.action === "details" && !blocks.credentials
  });
  if (!shown) return null;
  const open = Boolean(action);
  const token =
    resources.find(
      (resource): resource is HoneyToken =>
        resource.kind === "honey" && resource.id === shown.entry.id
    ) ?? shown.entry;
  const onOpenChange = (next: boolean) => {
    if (!next) onClose();
  };
  const revoke = () =>
    onApply(
      (current) =>
        current
          .filter((resource) => !isDecoyOf(token)(resource))
          .map((resource) =>
            resource.kind === "honey" && resource.id === token.id
              ? { ...resource, status: "revoked" as const, updatedAt: new Date().toISOString() }
              : resource
          ),
      {
        title: `已成功吊销蜜罐令牌“${token.name}”`
      }
    );

  if (shown.action === "edit")
    return (
      <EditHoneyTokenFlow
        key={session}
        token={token}
        open={open}
        onOpenChange={onOpenChange}
        block={blocks.edit}
        onSave={(value) => {
          const renamed = new Map(
            token.mappedKeys.map((key, index) => [key, value.mappedKeys[index] ?? key])
          );
          onApply(
            (current) =>
              current.map((resource) => {
                if (resource.kind === "honey" && resource.id === token.id)
                  return { ...resource, ...value, updatedAt: new Date().toISOString() };
                if (isDecoyOf(token)(resource))
                  return { ...resource, name: renamed.get(resource.name) ?? resource.name };
                return resource;
              }),
            { title: "AWS 蜜罐令牌更新成功" }
          );
          onClose();
        }}
      />
    );

  if (shown.action === "revoke")
    return (
      <RevokeHoneyTokenDialog
        token={token}
        open={open}
        onOpenChange={onOpenChange}
        block={blocks.revoke}
        onRevoke={() => {
          revoke();
          onClose();
        }}
      />
    );

  const credentials = Object.fromEntries(
    CREDENTIAL_FIELDS.map(({ key }) => [key, loadedCredentials?.[key]])
  );
  return (
    <HoneyTokenDetailsSheet
      token={token}
      key={session}
      credentials={credentials}
      open={open}
      onOpenChange={onOpenChange}
      onRevoke={revoke}
      blocks={blocks}
      onReset={() =>
        onApply(
          (current) =>
            current.map((resource) =>
              resource.kind === "honey" && resource.id === token.id
                ? { ...resource, status: "active" as const, events: [] }
                : resource
            ),
          { title: `蜜罐令牌“${token.name}”已重置` }
        )
      }
    />
  );
}
