import { useId, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@infisical/cipher/ui/alert-dialog";
import { Button } from "@infisical/cipher/ui/button";
import { Code } from "@infisical/cipher/ui/code";
import { CodeBlock } from "@infisical/cipher/ui/code-block";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Field, FieldSet } from "@infisical/cipher/ui/field";
import { FileInput } from "@infisical/cipher/ui/file-input";
import { Input } from "@infisical/cipher/ui/input";
import { Item } from "@infisical/cipher/ui/item";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { MultiSelect } from "@infisical/cipher/ui/multi-select";
import { SheetSections } from "@infisical/cipher/ui/sheet";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { Snippet } from "@infisical/cipher/ui/snippet";
import { Switch } from "@infisical/cipher/ui/switch";
import { StatusText, Text } from "@infisical/cipher/ui/text";

import { isInfisicalCloud } from "@app/helpers/platform";
import { bytesToBase64 } from "@app/helpers/string";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import {
  MicrosoftAutoenrollmentChannelBindingStatus,
  type TMicrosoftAutoenrollmentEnrollment,
  type TMicrosoftAutoenrollmentGroup,
  type TMicrosoftAutoenrollmentOtherProfile,
  type TPkiApplicationEnrollmentState
} from "@app/hooks/api/pkiApplications/types";

import { useDebounced } from "../../access/org/use-debounced";
import { errorMessage, failed, saved } from "../../access/toast";
import { ConnectionCombobox } from "../../components/connection-combobox";
import { useConnectionCreateAction } from "../../components/connection-create-action";
import { useV4Adapter } from "../../data/adapters";
import {
  countText,
  ENROLLMENT_DOCS,
  type EnrollmentPanelProps,
  type MicrosoftAutoenrollmentDraft,
  parseCount,
  withDraft
} from "./enrollment-model";
import { EnrollmentBody, EnrollmentFooter } from "./enrollment-shared";

const DEFAULT_RENEW_BEFORE_DAYS = 42;
const MAX_RENEW_BEFORE_DAYS = 3650;
const MAX_ALLOWED_GROUPS = 50;
const MAX_GROUP_SEARCH_LENGTH = 64;
const MAX_GROUP_RESULTS = 50;
const MAX_KEYTAB_BYTES = 64 * 1024;
const KEYTAB_FILE_NAME = "infisical.keytab";
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_DAY = 86400;
const MIN_WINDOWS_RENEWAL_PERIOD_SECONDS = 8 * SECONDS_PER_HOUR;

type Draft = MicrosoftAutoenrollmentDraft;
type ErrorKey = "keytabFile" | "connectionId" | "allowedGroups" | "renewBeforeDays";
type Errors = Partial<Record<ErrorKey, string>>;
type Edit = (patch: Partial<Draft>) => void;

const formatRenewalPeriod = (seconds: number) => {
  const days = Math.floor(seconds / SECONDS_PER_DAY);
  const hours = Math.floor((seconds % SECONDS_PER_DAY) / SECONDS_PER_HOUR);
  const parts = [
    days ? `${days} ${days === 1 ? "day" : "days"}` : null,
    hours ? `${hours} ${hours === 1 ? "hour" : "hours"}` : null
  ].filter(Boolean);
  return parts.length ? parts.join(" ") : "less than an hour";
};

const renewalNoteOf = (initial: TMicrosoftAutoenrollmentEnrollment | null) => {
  const seconds = initial?.effectiveRenewBeforeSeconds;
  if (seconds == null || !initial) return "";
  if (seconds <= MIN_WINDOWS_RENEWAL_PERIOD_SECONDS)
    return " Windows never renews certificates this short-lived, so computers request a new one instead.";
  if (seconds === initial.renewBeforeDays * SECONDS_PER_DAY) return "";
  return ` For this profile, Windows renews ${formatRenewalPeriod(seconds)} before expiry.`;
};

const hostOf = (servicePrincipalName: string) => servicePrincipalName.split("@")[0].toLowerCase();

const reuseCandidateOf = (
  otherProfiles: TMicrosoftAutoenrollmentOtherProfile[],
  initial: TMicrosoftAutoenrollmentEnrollment | null,
  instancePrincipal: string | undefined
) => {
  if (!instancePrincipal) return undefined;
  const current = initial?.servicePrincipalName.toLowerCase();
  return otherProfiles
    .filter(
      (profile) =>
        hostOf(profile.servicePrincipalName) === instancePrincipal &&
        (!initial ||
          profile.servicePrincipalName.toLowerCase() !== current ||
          profile.keyVersion > initial.keyVersion)
    )
    .reduce<TMicrosoftAutoenrollmentOtherProfile | undefined>((best, profile) => {
      if (!best) return profile;
      const isSame = profile.servicePrincipalName.toLowerCase() === current;
      const isBestSame = best.servicePrincipalName.toLowerCase() === current;
      if (isSame !== isBestSame) return isSame ? profile : best;
      return profile.keyVersion > best.keyVersion ? profile : best;
    }, undefined);
};

const KeytabRow = ({ details, actions }: { details: string; actions?: React.ReactNode }) => (
  <Item
    variant="outline"
    icon="file-key"
    mono
    title={KEYTAB_FILE_NAME}
    description={details}
    actions={actions}
  />
);

const LdapConnectionField = ({
  projectId,
  value,
  error,
  onChange
}: {
  projectId: string;
  value: string;
  error?: string;
  onChange: (connectionId: string) => void;
}) => {
  const adapter = useV4Adapter("pkiApplications");
  const connections = adapter.useLdapConnections(projectId);
  const create = useConnectionCreateAction(projectId, {
    app: AppConnection.LDAP,
    onCreated: (connection) => onChange(connection.id)
  });
  const listed = connections.data ?? [];
  return (
    <>
      <Field
        label="LDAP 连接"
        name="connectionId"
        description="需要使用 Active Directory 提供程序的 LDAP 连接。将在域中查找每台计算机的 DNS 名称。"
        error={error}
      >
        <ConnectionCombobox
          label="LDAP 连接"
          placeholder="选择 LDAP 连接"
          connections={[
            ...listed,
            ...create.created.filter((entry) => !listed.some(({ id }) => id === entry.id))
          ]}
          app={AppConnection.LDAP}
          value={value}
          loading={connections.isPending}
          invalid={Boolean(error)}
          footer={create.footer}
          onChange={onChange}
        />
      </Field>
      {create.sheet}
    </>
  );
};

const AllowedGroupsField = ({
  connectionId,
  value,
  error,
  onChange
}: {
  connectionId: string;
  value: TMicrosoftAutoenrollmentGroup[];
  error?: string;
  onChange: (groups: TMicrosoftAutoenrollmentGroup[]) => void;
}) => {
  const adapter = useV4Adapter("pkiApplications");
  const [search, setSearch] = useState("");
  const query = useDebounced(search.trim().slice(0, MAX_GROUP_SEARCH_LENGTH));
  const groups = adapter.useLdapGroups(connectionId || undefined, query || undefined);
  const known = [...value, ...(groups.data?.groups ?? [])].filter(
    (group, index, all) => all.findIndex((entry) => entry.sid === group.sid) === index
  );
  const searchError =
    connectionId && groups.error
      ? errorMessage(groups.error) || "Could not search Active Directory."
      : undefined;
  const shownError = error ?? searchError;
  return (
    <Field
      label="AD 用户组"
      name="allowedGroups"
      optional
      description="仅属于以下任一组中的计算机可以注册。留空则允许域内的所有计算机。"
      error={shownError}
    >
      <MultiSelect
        label="AD 用户组"
        placeholder="按名称搜索用户组"
        searchPlaceholder="按名称搜索用户组"
        emptyText={connectionId ? "未找到用户组" : "请先选择 LDAP 连接"}
        noMatchText={connectionId ? "No matching groups" : "Select an LDAP connection first"}
        footer={
          groups.data?.isTruncated
            ? `Showing the first ${MAX_GROUP_RESULTS} groups. Type to narrow the search.`
            : undefined
        }
        invalid={Boolean(shownError)}
        options={known.map((group) => ({
          value: group.sid,
          label: group.name,
          description: group.sid
        }))}
        value={value.map((group) => group.sid)}
        loading={groups.isFetching}
        onSearch={setSearch}
        onChange={(sids) =>
          onChange(sids.flatMap((sid) => known.find((group) => group.sid === sid) ?? []))
        }
      />
    </Field>
  );
};

const KeytabSection = ({
  value,
  error,
  initial,
  instancePrincipalName,
  principalError,
  reuseCandidate,
  edit
}: {
  value: Draft;
  error?: string;
  initial: TMicrosoftAutoenrollmentEnrollment | null;
  instancePrincipalName?: string;
  principalError: unknown;
  reuseCandidate?: TMicrosoftAutoenrollmentOtherProfile;
  edit: Edit;
}) => {
  const { reuseFrom, replacingKeytab } = value;
  const uploadShown = !reuseFrom && (!initial || replacingKeytab);
  const otherHost =
    Boolean(initial && instancePrincipalName) &&
    !replacingKeytab &&
    !reuseFrom &&
    hostOf(initial?.servicePrincipalName ?? "") !== instancePrincipalName?.toLowerCase();

  let details: string | undefined;
  if (reuseFrom)
    details = `${reuseFrom.servicePrincipalName}, key version ${reuseFrom.keyVersion}, same as ${reuseFrom.profileName}`;
  else if (initial && !replacingKeytab)
    details = `${initial.servicePrincipalName}, key version ${initial.keyVersion}`;

  const replace = () =>
    edit({
      reuseFrom: null,
      replacingKeytab: true,
      ...(reuseFrom &&
        value.connectionId === reuseFrom.connectionId && {
          connectionId: value.connectionBeforeReuse
        })
    });

  let actions: React.ReactNode;
  if (details)
    actions = (
      <Button variant="outline" size="sm" onClick={replace}>
        替换
      </Button>
    );
  else if (initial && replacingKeytab)
    actions = (
      <Button
        variant="outline"
        size="sm"
        onClick={() => edit({ keytabFile: null, replacingKeytab: false })}
      >
        保留当前 keytab
      </Button>
    );

  let ktpass: React.ReactNode = <Skeleton height={80} />;
  if (instancePrincipalName)
    ktpass = (
      <CodeBlock
        label="命令提示符"
        wrap
        code={`ktpass -princ ${instancePrincipalName}@<REALM> -mapuser <DOMAIN>\\<service-account> -crypto AES256-SHA1 -ptype KRB5_NT_PRINCIPAL -pass * -out ${KEYTAB_FILE_NAME}`}
      />
    );
  else if (principalError)
    ktpass = (
      <Alert tone="bad" title="无法构建 ktpass 命令">
        {errorMessage(principalError)}
      </Alert>
    );

  return (
    <>
      {uploadShown && !value.keytabFile && reuseCandidate && (
        <FieldSet legend={`确定要复用 ${reuseCandidate.profileName} 的 keytab 吗？`}>
          <KeytabRow
            details={`${reuseCandidate.servicePrincipalName}, key version ${reuseCandidate.keyVersion}`}
            actions={
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  edit({
                    keytabFile: null,
                    reuseFrom: reuseCandidate,
                    connectionBeforeReuse: value.connectionId,
                    connectionId: reuseCandidate.connectionId
                  })
                }
              >
                使用此 keytab
              </Button>
            }
          />
        </FieldSet>
      )}
      <FieldSet
        legend="Kerberos keytab"
        help={
          <DocumentationLink
            href={ENROLLMENT_DOCS.microsoftAutoenrollment}
            subject="Microsoft Autoenrollment"
          />
        }
        actions={actions}
      >
        {details && <KeytabRow details={details} />}
        {otherHost && (
          <Alert tone="warn" title="Keytab 适用于其他主机名">
            计算机请求 <Code>{instancePrincipalName}</Code>。请将 keytab 替换为对应名称的 keytab。
          </Alert>
        )}
        {uploadShown && (
          <Stack gap={12}>
            <Text muted>
              请先在域控制器上为服务账户启用 AES。否则，票据可能会使用 RC4 加密，导致 keytab 无法读取。
            </Text>
            <CodeBlock
              label="PowerShell"
              wrap
              code="Set-ADUser <service-account> -KerberosEncryptionType AES128,AES256"
            />
            <Text muted>
              然后使用您的 Realm 和服务账户运行此命令，并上传其生成的文件。
            </Text>
            {ktpass}
            <StatusText tone="warn" size="sm">
              对同一账户再次运行 ktpass 会使此前为其生成的 keytab 失效。请将新的 keytab 上传至所有使用该文件的配置文件。
            </StatusText>
            <Field name="keytabFile" error={error}>
              <FileInput
                accept=".keytab"
                title="上传 keytab"
                hint="The .keytab file the command created"
                aria-label="上传 keytab"
                files={value.keytabFile ? [value.keytabFile] : undefined}
                onFiles={(files) => {
                  if (files[0]) edit({ keytabFile: files[0] });
                }}
                onRemove={() => edit({ keytabFile: null })}
              />
            </Field>
          </Stack>
        )}
      </FieldSet>
    </>
  );
};

const ChannelBindingSection = ({
  initial,
  value,
  edit
}: {
  initial: TMicrosoftAutoenrollmentEnrollment | null;
  value: boolean;
  edit: Edit;
}) => {
  const isCloud = isInfisicalCloud();
  const status = initial?.channelBinding.status;
  return (
    <FieldSet
      legend="TLS 通道绑定"
      description="Windows 会将每次登录绑定到计算机所见的 HTTPS 证书。绑定到其他证书的登录将被拒绝，因此其他站点捕获的登录无法用于在此获取证书。"
    >
      {!value && status === MicrosoftAutoenrollmentChannelBindingStatus.Unverifiable && (
        <Alert tone="warn" title="无法检查通道绑定">
          {isCloud
            ? "Infisical 目前无法检查 TLS 通道绑定，因此请求已被拒绝。请联系 Infisical 支持团队。"
            : `${initial?.channelBinding.reason} 请求已被拒绝。如果无法解决此问题，请开启下方的“跳过通道绑定检查”。`}
        </Alert>
      )}
      <Switch
        layout="row"
        label="跳过通道绑定检查"
        description={`${isCloud
            ? "Turn on only if computers reach Infisical through a proxy that inspects HTTPS."
            : "Turn on only if computers reach Infisical through a proxy that inspects HTTPS, or this instance can't check bindings."} 开启后，使计算机向其登录的站点即可以该计算机的身份请求证书。${!isCloud && !value && status === MicrosoftAutoenrollmentChannelBindingStatus.NotChecked
            ? ` ${initial?.channelBinding.reason}`
            : ""}`}
        checked={value}
        onCheckedChange={(allowAnyChannelBinding) => edit({ allowAnyChannelBinding })}
      />
    </FieldSet>
  );
};

const ReenrollField = ({
  templateName,
  dirty,
  busy,
  onConfirm
}: {
  templateName: string;
  dirty: boolean;
  busy: boolean;
  onConfirm: () => Promise<boolean>;
}) => {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const confirm = async () => {
    setPending(true);
    try {
      if (await onConfirm()) setOpen(false);
    } finally {
      setPending(false);
    }
  };
  return (
    <>
      <Field
        label="重新注册计算机"
        description="使每台仍可注册的计算机在下次获取注册策略时请求新证书。"
      >
        <Inline>
          <Button
            variant="outline"
            size="sm"
            disabledReason={
              (dirty && "Save or discard your changes before re-enrolling computers") ||
              (busy && "Wait for the save to finish") ||
              undefined
            }
            onClick={() => setOpen(true)}
          >
            重新注册所有计算机
          </Button>
        </Inline>
      </Field>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent icon="alert" pending={pending}>
          <AlertDialogHeader>
            <AlertDialogTitle>重新注册以下项目的所有计算机： {templateName}?</AlertDialogTitle>
            <AlertDialogDescription>
              每台持有此证书配置文件所签发证书且仍具备注册资格的计算机，将在下次获取注册策略时请求新证书，该过程最多可能需要 8 小时。如果该配置文件受审批策略管控，每次请求都将等待审批。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction loading={pending} onClick={confirm}>
              重新注册
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const validate = (value: Draft, keytabRequired: boolean, reuseOffered: boolean): Errors => {
  const renew = parseCount(value.renewBeforeDays);
  let keytabFile: string | undefined;
  if (value.keytabFile?.size === 0) keytabFile = "The keytab file is empty.";
  else if (value.keytabFile && value.keytabFile.size > MAX_KEYTAB_BYTES)
    keytabFile = "The keytab must be 64 KB or smaller.";
  else if (keytabRequired && !value.keytabFile && !value.reuseFrom)
    keytabFile = reuseOffered
      ? "Upload a keytab, or select Use this keytab."
      : "Upload the keytab the command created.";
  return {
    keytabFile,
    connectionId: value.connectionId ? undefined : "Select an LDAP connection.",
    allowedGroups:
      value.allowedGroups.length > MAX_ALLOWED_GROUPS
        ? `Select at most ${MAX_ALLOWED_GROUPS} groups.`
        : undefined,
    renewBeforeDays:
      renew === null || Number.isNaN(renew) || renew < 1 || renew > MAX_RENEW_BEFORE_DAYS
        ? `Must be between 1 and ${MAX_RENEW_BEFORE_DAYS}`
        : undefined
  };
};

const initialOf = ({
  microsoftAutoenrollment: initial
}: TPkiApplicationEnrollmentState): Draft => ({
  connectionId: initial?.connectionId ?? "",
  allowedGroups: initial?.allowedGroups ?? [],
  renewBeforeDays: countText(initial?.renewBeforeDays ?? DEFAULT_RENEW_BEFORE_DAYS),
  keytabFile: null,
  reuseFrom: null,
  connectionBeforeReuse: "",
  replacingKeytab: false,
  allowAnyChannelBinding: initial?.allowAnyChannelBinding ?? false
});

export const MicrosoftAutoenrollmentEnrollmentPanel = ({
  applicationId,
  profileId,
  projectId,
  state,
  header,
  body,
  draft,
  onDraft,
  onSaved,
  onCancel,
  busy,
  run,
  onUpgradeRequired
}: EnrollmentPanelProps<"microsoft-autoenrollment"> & {
  onUpgradeRequired?: () => void;
}) => {
  const adapter = useV4Adapter("pkiApplications");
  const set = adapter.useSetMicrosoftAutoenrollmentEnrollment();
  const clear = adapter.useClearMicrosoftAutoenrollmentEnrollment();
  const reenroll = adapter.useReenrollMicrosoftAutoenrollmentComputers();
  const principal = adapter.useMicrosoftAutoenrollmentServicePrincipal(applicationId, profileId);
  const formId = useId();
  const [errors, setErrors] = useState<Errors>({});
  const configured = state.microsoftAutoenrollmentConfigured;
  const initial = state.microsoftAutoenrollment;
  const savedDraft = initialOf(state);
  const { value, change } = withDraft<Draft>(savedDraft, draft, onDraft);
  const instancePrincipalName = principal.data?.servicePrincipalName;
  const reuseCandidate = reuseCandidateOf(
    state.microsoftAutoenrollmentOtherProfiles,
    initial,
    instancePrincipalName?.toLowerCase()
  );

  const edit: Edit = (patch) => {
    setErrors((current) => {
      const next = { ...current };
      (Object.keys(patch) as ErrorKey[]).forEach((key) => delete next[key]);
      if ("reuseFrom" in patch || "replacingKeytab" in patch) delete next.keytabFile;
      return next;
    });
    change(patch);
  };

  const changed = (key: keyof Draft) =>
    !initial || JSON.stringify(value[key]) !== JSON.stringify(savedDraft[key]);

  const submit = async () => {
    const next = validate(value, !initial || value.replacingKeytab, Boolean(reuseCandidate));
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    if (onUpgradeRequired) {
      onUpgradeRequired();
      return;
    }
    try {
      const keytab = value.keytabFile
        ? bytesToBase64(new Uint8Array(await value.keytabFile.arrayBuffer()))
        : undefined;
      await run(() =>
        set.mutateAsync({
          applicationId,
          profileId,
          connectionId: changed("connectionId") ? value.connectionId : undefined,
          allowedGroupSids: changed("allowedGroups")
            ? value.allowedGroups.map((group) => group.sid)
            : undefined,
          renewBeforeDays: changed("renewBeforeDays")
            ? (parseCount(value.renewBeforeDays) ?? undefined)
            : undefined,
          keytab,
          reuseKeytab: value.reuseFrom ? { profileId: value.reuseFrom.profileId } : undefined,
          allowAnyChannelBinding: changed("allowAnyChannelBinding")
            ? value.allowAnyChannelBinding
            : undefined
        })
      );
      saved(configured ? "Microsoft Autoenrollment saved" : "Microsoft Autoenrollment enabled");
      onSaved();
    } catch (error) {
      failed(
        configured
          ? "Couldn't save Microsoft Autoenrollment"
          : "Couldn't enable Microsoft Autoenrollment",
        error
      );
    }
  };

  const reenrollComputers = async () => {
    if (onUpgradeRequired) {
      onUpgradeRequired();
      return true;
    }
    try {
      await run(() => reenroll.mutateAsync({ applicationId, profileId }));
      saved(
        "Computers will request new certificates the next time they fetch the enrollment policy, within 8 hours."
      );
      return true;
    } catch (error) {
      failed("Couldn't re-enroll computers", error);
      return false;
    }
  };

  return (
    <SheetSections
      header={header}
      footer={
        <EnrollmentFooter
          method="microsoft-autoenrollment"
          configured={configured}
          formId={formId}
          dirty={Boolean(draft)}
          pending={busy}
          busy={busy}
          onCancel={onCancel}
          applicationId={applicationId}
          profileId={profileId}
          clear={clear}
          consequence="Computers keep asking this profile for certificates until you remove its enrollment policy URL from Group Policy, and approved requests that computers haven't picked up yet can no longer be collected."
        />
      }
    >
      <EnrollmentBody {...body}>
        <form
          id={formId}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <Stack gap={24}>
            {configured && initial && (
              <FieldSet legend="端点">
                <Field
                  label="注册策略 URL"
                  description="在“组策略”的“证书注册策略”下添加该项，并使用 Windows 集成身份验证。"
                >
                  <Snippet
                    label="注册策略 URL"
                    copyLabel="Copy enrollment policy URL"
                    value={initial.policyUrl}
                  />
                </Field>
                <Field label="策略 ID">
                  <Snippet label="策略 ID" copyLabel="Copy policy ID" value={initial.policyId} />
                </Field>
              </FieldSet>
            )}
            <KeytabSection
              value={value}
              error={errors.keytabFile}
              initial={initial}
              instancePrincipalName={instancePrincipalName}
              principalError={principal.error}
              reuseCandidate={reuseCandidate}
              edit={edit}
            />
            <FieldSet legend="Active Directory">
              <LdapConnectionField
                projectId={projectId}
                value={value.connectionId}
                error={errors.connectionId}
                onChange={(connectionId) => edit({ connectionId })}
              />
            </FieldSet>
            <FieldSet legend="允许的计算机">
              <AllowedGroupsField
                connectionId={value.connectionId}
                value={value.allowedGroups}
                error={errors.allowedGroups}
                onChange={(allowedGroups) => edit({ allowedGroups })}
              />
            </FieldSet>
            <ChannelBindingSection
              initial={initial}
              value={value.allowAnyChannelBinding}
              edit={edit}
            />
            <FieldSet legend="续期">
              <Field
                label="提前续期（天）"
                name="renewBeforeDays"
                description={`Windows 在证书到期前多少天进行续期。${renewalNoteOf(initial)}`}
                error={errors.renewBeforeDays}
              >
                <Input
                  inputMode="numeric"
                  value={value.renewBeforeDays}
                  invalid={Boolean(errors.renewBeforeDays)}
                  onChange={(event) => edit({ renewBeforeDays: event.target.value })}
                />
              </Field>
              {configured && initial && (
                <ReenrollField
                  templateName={initial.templateName}
                  dirty={Boolean(draft)}
                  busy={busy}
                  onConfirm={reenrollComputers}
                />
              )}
            </FieldSet>
          </Stack>
        </form>
      </EnrollmentBody>
    </SheetSections>
  );
};
