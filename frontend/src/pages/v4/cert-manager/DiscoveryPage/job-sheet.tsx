import { useState } from "react";
import { useDiscardChangesGuard } from "@infisical/cipher/hooks/use-discard-changes-guard";
import { TilePicker } from "@infisical/cipher/patterns/tile-picker";
import { DiscardChangesAlertDialog } from "@infisical/cipher/ui/alert-dialog";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import { Field, FieldError, FieldSet } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { MultiStep, type MultiStepStep } from "@infisical/cipher/ui/multi-step";
import { Select } from "@infisical/cipher/ui/select";
import { Switch } from "@infisical/cipher/ui/switch";
import { TagsInput } from "@infisical/cipher/ui/tags-input";
import { Textarea } from "@infisical/cipher/ui/textarea";

import {
  getDiscoveryDocsUrl,
  MAX_FOLDER_DEPTH,
  MAX_KUBERNETES_NAMESPACES,
  PKI_DISCOVERY_TYPE_MAP
} from "@app/helpers/pkiDiscovery";
import { isInfisicalCloud } from "@app/helpers/platform";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { GatewayCapability } from "@app/hooks/api/gateways-v2/types";
import {
  PkiDiscoveryType,
  type TPkiDiscovery,
  WindowsCertificateStore,
  WindowsCertificateStoreLabels
} from "@app/hooks/api/pkiDiscovery/types";

import { readableFailure } from "../../access/toast";
import { useConnectionCreateAction } from "../../components/connection-create-action";
import { providerMedia } from "../../components/provider-label";
import { useMultiStepClose } from "../../components/use-multi-step-close";
import { useV4Adapter } from "../../data/adapters";
import { GatewayPicker } from "../../networking/gateway-picker";
import { stepAside } from "../components/step-aside";
import { BadgeList, DiscoveryTypeIcon, DiscoveryTypeLabel } from "./discovery-shared";
import {
  CA_CERTIFICATE_STORES,
  createJobDto,
  DEFAULT_TLS_PORTS,
  type JobDraft,
  type JobErrors,
  jobDraft,
  jobErrors,
  MAX_DOMAINS,
  MAX_IPS,
  MAX_PORTS,
  MAX_SEARCH_FOLDERS,
  MAX_SKIP_FOLDERS,
  MIN_CIDR_PREFIX,
  parseTargets,
  SCAN_INTERVAL_OPTIONS,
  updateJobDto,
  validateKubernetesNamespace,
  validateLinuxFolder
} from "./job-form";

type StepProps = {
  draft: JobDraft;
  errors: JobErrors;
  set: <K extends keyof JobDraft>(key: K, value: JobDraft[K]) => void;
};

const STORE_DESCRIPTIONS: Record<WindowsCertificateStore, string> = {
  [WindowsCertificateStore.Personal]:
    "Server certificates for IIS, Remote Desktop, SQL Server and most other applications.",
  [WindowsCertificateStore.WebHosting]: "Certificates added for IIS sites.",
  [WindowsCertificateStore.RemoteDesktop]: "The certificate Remote Desktop uses on this server.",
  [WindowsCertificateStore.IntermediateCertificationAuthorities]: "Intermediate CA certificates.",
  [WindowsCertificateStore.TrustedRootCertificationAuthorities]:
    "Root CAs this server trusts, including the public ones built into Windows."
};

const SERVER_STORES = [
  WindowsCertificateStore.Personal,
  WindowsCertificateStore.WebHosting,
  WindowsCertificateStore.RemoteDesktop
];

const TargetsStep = ({ draft, errors, set }: StepProps) => (
  <Stack gap={16}>
    <Field
      label="目标"
      description={`域名、IP 地址或 CIDR 范围，每行一个。最多 ${MAX_DOMAINS} 个域名或 ${MAX_IPS} 个 IP，CIDR 范围最大支持 /${MIN_CIDR_PREFIX}。`}
      error={errors.targets}
      wide
    >
      <Textarea
        mono
        rows={5}
        value={draft.targets}
        placeholder={"example.com\napi.example.com\n192.168.1.0/24"}
        aria-invalid={Boolean(errors.targets) || undefined}
        onChange={(event) => set("targets", event.target.value)}
      />
    </Field>
    <Field
      label="端口"
      description={`最多 ${MAX_PORTS} 个端口，以逗号分隔。支持诸如 8000-8004 的范围。`}
      error={errors.ports}
      wide
    >
      <Input
        mono
        value={draft.ports}
        placeholder={DEFAULT_TLS_PORTS}
        invalid={Boolean(errors.ports)}
        autoComplete="off"
        onChange={(event) => set("ports", event.target.value)}
      />
    </Field>
    <Field
      label="网关"
      optional
      description={`使用网关访问私有网络上的目标。${isInfisicalCloud()
          ? ""
          : " Self-hosted instances can also set ALLOW_INTERNAL_IP_CONNECTIONS=true to scan private networks without one."}`}
      wide
    >
      <GatewayPicker
        label="网关"
        noGatewayLabel="No gateway"
        value={{ gatewayId: draft.gatewayId, gatewayPoolId: draft.gatewayPoolId }}
        onChange={(next) => {
          set("gatewayId", next.gatewayId);
          set("gatewayPoolId", next.gatewayPoolId);
        }}
      />
    </Field>
  </Stack>
);

const HostsStep = ({
  draft,
  errors,
  set,
  projectId,
  app,
  connectionLabel,
  unit = "server",
  capability
}: StepProps & {
  projectId: string;
  app: AppConnection.SSH | AppConnection.WinRM | AppConnection.Kubernetes;
  connectionLabel: string;
  unit?: "server" | "cluster";
  capability: GatewayCapability;
}) => {
  const { connections, isPending } = useV4Adapter("pkiDiscovery").useHostConnections(
    [app],
    projectId
  );
  const { data: gateways } = useV4Adapter("networking").useGateways();
  const incapable = new Set(
    (gateways ?? [])
      .filter((gateway) => gateway.capabilities?.[capability] !== true)
      .map((gateway) => gateway.id)
  );
  const unusableReason = (connection: {
    gatewayId?: string | null;
    gatewayPoolId?: string | null;
  }) => {
    if (!connection.gatewayId && !connection.gatewayPoolId) return "No gateway";
    if (connection.gatewayId && incapable.has(connection.gatewayId)) return "Update gateway";
    return undefined;
  };
  const listed = [
    ...connections.filter((connection) => !unusableReason(connection)),
    ...connections.filter((connection) => unusableReason(connection))
  ];
  const missingSelected = draft.connections.filter(
    (selected) => !connections.some((connection) => connection.id === selected.id)
  );
  const [createdError, setCreatedError] = useState<string>();
  const create = useConnectionCreateAction(projectId, {
    app,
    onCreated: (connection) => {
      const reason = unusableReason(connection);
      if (reason === "No gateway") {
        setCreatedError(
          `${connection.name} has no gateway. Add one to the connection to scan this ${unit}.`
        );
        return;
      }
      if (reason) {
        setCreatedError(
          `The gateway on ${connection.name} is too old for certificate scanning. Update it to the latest version.`
        );
        return;
      }
      setCreatedError(undefined);
      if (draft.connections.some((selected) => selected.id === connection.id)) return;
      set("connections", [...draft.connections, { id: connection.id, name: connection.name }]);
    }
  });
  const media = providerMedia("app-connection", app);
  const options = [
    ...listed.map((connection) => ({
      value: connection.id,
      label: connection.name,
      media,
      description: unusableReason(connection),
      disabled: Boolean(unusableReason(connection))
    })),
    ...missingSelected.map((connection) => ({
      value: connection.id,
      label: connection.name,
      media
    }))
  ];
  const names = new Map(options.map((option) => [option.value, option.label]));
  return (
    <>
      <Field
        label={`${connectionLabel} 个连接`}
        description={
          !isPending && !connections.length && !create.footer
            ? `您没有任何 ${connectionLabel} 连接的访问权限。请联系管理员创建。`
            : `每个 ${unit} 对应一个连接。仅可选择使用网关的连接。`
        }
        error={createdError ?? errors.connections}
        wide
      >
        <Combobox
          multiple
          label={`${connectionLabel} 个连接`}
          placeholder="选择连接"
          emptyText={`暂无 ${connectionLabel} 连接`}
          disabled={isPending}
          invalid={Boolean(createdError ?? errors.connections)}
          options={options}
          footer={create.footer}
          value={draft.connections.map((connection) => connection.id)}
          onValueChange={(ids) => {
            setCreatedError(undefined);
            set(
              "connections",
              ids.map((id) => ({ id, name: names.get(id) ?? id }))
            );
          }}
        />
      </Field>
      {create.sheet}
    </>
  );
};

const FolderListField = ({
  label,
  description,
  value,
  error,
  maxFolders,
  onChange
}: {
  label: string;
  description: string;
  value: string[];
  error?: string;
  maxFolders: number;
  onChange: (value: string[]) => void;
}) => {
  const [tagError, setTagError] = useState<string>();
  const message = tagError ?? error;
  return (
    <Field label={label} description={description} error={message} wide>
      <TagsInput
        mono
        label={label}
        value={value}
        placeholder="输入文件夹并按 Enter"
        invalid={Boolean(message)}
        validate={(tag, existing) => {
          if (existing.includes(tag)) return "This folder is already in the list";
          if (existing.length >= maxFolders)
            return `Add up to ${maxFolders} ${label.toLowerCase()}`;
          return validateLinuxFolder(tag);
        }}
        onValidationChange={setTagError}
        onValueChange={onChange}
      />
    </Field>
  );
};

const FoldersStep = ({ draft, errors, set }: StepProps) => (
  <Stack gap={16}>
    <FolderListField
      label="搜索文件夹"
      description="在每台服务器上搜索的绝对路径（包含子文件夹）。"
      value={draft.searchFolderPaths}
      error={errors.searchFolderPaths}
      maxFolders={MAX_SEARCH_FOLDERS}
      onChange={(next) => set("searchFolderPaths", next)}
    />
    <FolderListField
      label="跳过文件夹"
      description="搜索中排除的文件夹。/proc、/sys 和 /dev 始终会被跳过。"
      value={draft.skipFolderPaths}
      error={errors.skipFolderPaths}
      maxFolders={MAX_SKIP_FOLDERS}
      onChange={(next) => set("skipFolderPaths", next)}
    />
  </Stack>
);

const OptionsStep = ({ draft, errors, set }: StepProps) => (
  <Stack gap={16}>
    <Field
      label="文件夹深度"
      description="要搜索的子文件夹深度。1 表示仅检查每个搜索文件夹内直接包含的文件。"
      error={errors.maxFolderDepth}
      wide
    >
      <Input
        type="number"
        min={1}
        max={MAX_FOLDER_DEPTH}
        value={draft.maxFolderDepth ?? ""}
        invalid={Boolean(errors.maxFolderDepth)}
        onChange={(event) =>
          set("maxFolderDepth", event.target.value === "" ? null : Number(event.target.value))
        }
      />
    </Field>
    <Switch
      layout="row"
      label="包含信任库和 CA 证书包"
      description="叶子证书始终随其证书链一起导入。开启此选项后，也可从不含叶子证书的文件（如信任包）中导入 CA 证书。"
      checked={draft.importStandaloneCaCertificates}
      onCheckedChange={(checked) => set("importStandaloneCaCertificates", checked)}
    />
  </Stack>
);

const StoreOptions = ({
  stores,
  value,
  disabled,
  onChange
}: {
  stores: WindowsCertificateStore[];
  value: WindowsCertificateStore[];
  disabled?: boolean;
  onChange: (stores: WindowsCertificateStore[]) => void;
}) => {
  const selected = new Set(value);
  return (
    <Stack gap={12}>
      {stores.map((store) => (
        <Checkbox
          key={store}
          label={WindowsCertificateStoreLabels[store]}
          description={STORE_DESCRIPTIONS[store]}
          disabled={disabled}
          checked={selected.has(store)}
          onCheckedChange={(checked) =>
            onChange(
              Object.values(WindowsCertificateStore).filter((entry) =>
                entry === store ? checked === true : selected.has(entry)
              )
            )
          }
        />
      ))}
    </Stack>
  );
};

const StoresStep = ({ draft, errors, set }: StepProps) => (
  <Stack gap={24}>
    <FieldSet legend="服务器证书存储">
      <StoreOptions
        stores={SERVER_STORES}
        value={draft.certificateStores}
        onChange={(next) => set("certificateStores", next)}
      />
    </FieldSet>
    <FieldSet legend="CA 证书存储区">
      <Stack gap={16}>
        <Switch
          layout="row"
          label="包含 CA 证书"
          description="导入所选存储中的 CA 证书。叶证书始终会连同其证书链一起导入。"
          checked={draft.importStandaloneCaCertificates}
          onCheckedChange={(checked) => {
            set("importStandaloneCaCertificates", checked);
            if (!checked)
              set(
                "certificateStores",
                draft.certificateStores.filter((store) => !CA_CERTIFICATE_STORES.includes(store))
              );
          }}
        />
        <StoreOptions
          stores={CA_CERTIFICATE_STORES}
          value={draft.certificateStores}
          disabled={!draft.importStandaloneCaCertificates}
          onChange={(next) => set("certificateStores", next)}
        />
      </Stack>
    </FieldSet>
    {errors.certificateStores && <FieldError>{errors.certificateStores}</FieldError>}
  </Stack>
);

const NamespacesStep = ({ draft, errors, set }: StepProps) => {
  const [tagError, setTagError] = useState<string>();
  const message = tagError ?? errors.namespaceDraft ?? errors.namespaces;
  return (
    <Field
      label="命名空间"
      optional
      description={
        draft.namespaces.length
          ? "每个集群中仅扫描这些命名空间。"
          : "将扫描每个集群中的所有命名空间。添加命名空间以仅扫描指定范围。"
      }
      error={message}
      wide
    >
      <TagsInput
        mono
        label="命名空间"
        value={draft.namespaces}
        draft={draft.namespaceDraft}
        placeholder="所有命名空间"
        invalid={Boolean(message)}
        validate={(tag, existing) => {
          if (existing.includes(tag)) return "This namespace is already in the list";
          if (existing.length >= MAX_KUBERNETES_NAMESPACES)
            return `Add up to ${MAX_KUBERNETES_NAMESPACES} namespaces`;
          return validateKubernetesNamespace(tag);
        }}
        onValidationChange={setTagError}
        onDraftChange={(next) => {
          set("namespaceDraft", next);
          if (!next.trim()) setTagError(undefined);
        }}
        onValueChange={(next) => set("namespaces", next)}
      />
    </Field>
  );
};

const DetailsStep = ({ draft, errors, set }: StepProps) => (
  <Stack gap={16}>
    <Field
      label="名称"
      description="小写字母、数字和连字符。"
      error={errors.name}
      wide
    >
      <Input
        mono
        value={draft.name}
        placeholder="my-discovery-job"
        invalid={Boolean(errors.name)}
        autoComplete="off"
        onChange={(event) => set("name", event.target.value)}
      />
    </Field>
    <Field label="描述" optional error={errors.description} wide>
      <Textarea
        rows={3}
        value={draft.description}
        placeholder="此任务检测的内容"
        aria-invalid={Boolean(errors.description) || undefined}
        onChange={(event) => set("description", event.target.value)}
      />
    </Field>
    <Switch
      layout="row"
      label="按计划扫描"
      description="关闭后仅在您手动启动时进行扫描。"
      checked={draft.isAutoScanEnabled}
      onCheckedChange={(checked) => set("isAutoScanEnabled", checked)}
    />
    {draft.isAutoScanEnabled && (
      <Field label="扫描间隔" error={errors.scanIntervalDays} wide>
        <Select
          label="扫描间隔"
          value={String(draft.scanIntervalDays)}
          options={SCAN_INTERVAL_OPTIONS}
          onValueChange={(next) => set("scanIntervalDays", Number(next))}
        />
      </Field>
    )}
  </Stack>
);

const ReviewStep = ({ draft }: { draft: JobDraft }) => {
  const networking = useV4Adapter("networking");
  const isNetwork = draft.discoveryType === PkiDiscoveryType.Network;
  const { data: gateways } = networking.useGateways();
  const { data: pools } = networking.usePools({
    enabled: isNetwork && Boolean(draft.gatewayPoolId)
  });
  let gatewayLabel = "None";
  if (draft.gatewayPoolId)
    gatewayLabel = pools?.find((pool) => pool.id === draft.gatewayPoolId)?.name ?? "Gateway pool";
  else if (draft.gatewayId)
    gatewayLabel = gateways?.find((gateway) => gateway.id === draft.gatewayId)?.name ?? "Gateway";
  const targets = parseTargets(draft.targets);
  const enabled = (value: boolean) => (value ? "Enabled" : "Disabled");
  const connectionNames = draft.connections.map((connection) => connection.name);
  const items: (readonly [string, React.ReactNode])[] = [
    ["Type", <DiscoveryTypeLabel key="type" type={draft.discoveryType} />],
    ["Name", <code key="name">{draft.name}</code>],
    ["Description", draft.description || "None"],
    [
      "Schedule",
      draft.isAutoScanEnabled
        ? (SCAN_INTERVAL_OPTIONS.find((option) => option.value === String(draft.scanIntervalDays))
            ?.label ?? `Every ${draft.scanIntervalDays} days`)
        : "Manual only"
    ]
  ];
  if (isNetwork)
    items.push(
      ["Domains", <BadgeList key="domains" items={targets.domains} max={4} mono />],
      ["IP ranges", <BadgeList key="ips" items={targets.ipRanges} max={4} mono />],
      ["Ports", <code key="ports">{draft.ports}</code>],
      ["Gateway", gatewayLabel]
    );
  if (draft.discoveryType === PkiDiscoveryType.LinuxServer)
    items.push(
      ["Connections", <BadgeList key="hosts" items={connectionNames} max={4} />],
      ["Search folders", <BadgeList key="search" items={draft.searchFolderPaths} max={4} mono />],
      ["Skip folders", <BadgeList key="skip" items={draft.skipFolderPaths} max={4} mono />],
      ["Folder depth", String(draft.maxFolderDepth)],
      ["Include trust stores and CA bundles", enabled(draft.importStandaloneCaCertificates)]
    );
  if (draft.discoveryType === PkiDiscoveryType.WindowsServer)
    items.push(
      ["Connections", <BadgeList key="hosts" items={connectionNames} max={4} />],
      [
        "Certificate stores",
        <BadgeList
          key="stores"
          items={draft.certificateStores.map((store) => WindowsCertificateStoreLabels[store])}
          max={3}
        />
      ],
      ["Include CA certificates", enabled(draft.importStandaloneCaCertificates)]
    );
  if (draft.discoveryType === PkiDiscoveryType.Kubernetes)
    items.push(
      ["Connections", <BadgeList key="clusters" items={connectionNames} max={4} />],
      [
        "Namespaces",
        draft.namespaces.length ? (
          <BadgeList key="namespaces" items={draft.namespaces} max={4} mono />
        ) : (
          "All namespaces"
        )
      ]
    );
  return <DataList variant="props" density="compact" items={items} />;
};

const TYPE_STEP_FIELDS: Record<string, (keyof JobDraft)[]> = {
  targets: ["targets", "ports", "gatewayId", "gatewayPoolId"],
  hosts: ["connections"],
  folders: ["searchFolderPaths", "skipFolderPaths"],
  options: ["maxFolderDepth", "maxFileSizeKb", "importStandaloneCaCertificates"],
  stores: ["certificateStores", "importStandaloneCaCertificates"],
  clusters: ["connections"],
  namespaces: ["namespaces", "namespaceDraft"],
  details: ["name", "description", "isAutoScanEnabled", "scanIntervalDays"]
};

const JobSheet = ({
  projectId,
  discovery,
  onClose
}: {
  projectId: string;
  discovery?: TPkiDiscovery;
  onClose: () => void;
}) => {
  const adapter = useV4Adapter("pkiDiscovery");
  const create = adapter.useCreateDiscovery();
  const update = adapter.useUpdateDiscovery();
  const isEdit = Boolean(discovery);
  const [type, setType] = useState<PkiDiscoveryType | undefined>(discovery?.discoveryType);
  const [initial, setInitial] = useState<JobDraft | undefined>(() =>
    discovery ? jobDraft(discovery.discoveryType, discovery) : undefined
  );
  const [draft, setDraft] = useState<JobDraft | undefined>(initial);
  const [errors, setErrors] = useState<JobErrors>({});
  const [step, setStep] = useState(0);
  const dirty =
    (!isEdit && step > 0) || (draft ? JSON.stringify(draft) !== JSON.stringify(initial) : false);
  const { requestDiscard, discardDialogProps } = useDiscardChangesGuard({
    isDirty: dirty,
    onDiscard: onClose
  });

  const set: StepProps["set"] = (key, value) => {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const check = (key: string) => () => {
    if (!draft) return false;
    const next = jobErrors(draft, TYPE_STEP_FIELDS[key]);
    setErrors(next);
    return !Object.values(next).some(Boolean);
  };

  const stepProps = draft ? { draft, errors, set } : undefined;
  const typeSteps = (): MultiStepStep[] => {
    if (!stepProps || !type) return [];
    if (type === PkiDiscoveryType.LinuxServer)
      return [
        {
          title: "主机",
          aside: stepAside("The scan runs from the gateway on each connection."),
          validate: check("hosts"),
          content: (
            <HostsStep
              {...stepProps}
              projectId={projectId}
              app={AppConnection.SSH}
              connectionLabel="SSH"
              capability={GatewayCapability.CertificateScan}
            />
          )
        },
        {
          title: "查找位置",
          aside: stepAside(
            "Only certificate files are opened: .pem, .crt, .cer, .der, .p7b, .pfx, .p12, .jks and .keystore.",
            "The SSH user needs read access to these folders, such as through a group or ACL. Folders it can't read are listed in the scan."
          ),
          validate: check("folders"),
          content: <FoldersStep {...stepProps} />
        },
        {
          title: "选项",
          aside: stepAside(
            "Private keys aren't imported.",
            "Keystores protected by a password are listed as locked. Set the password on the installation and the file is scanned again."
          ),
          validate: check("options"),
          content: <OptionsStep {...stepProps} />
        }
      ];
    if (type === PkiDiscoveryType.Kubernetes)
      return [
        {
          title: "集群",
          aside: stepAside(
            "Each Kubernetes connection is one cluster. The scan runs from the gateway on that connection, which reads the cluster's TLS secrets and sends back only the certificates."
          ),
          validate: check("clusters"),
          content: (
            <HostsStep
              {...stepProps}
              projectId={projectId}
              app={AppConnection.Kubernetes}
              connectionLabel="Kubernetes"
              unit="cluster"
              capability={GatewayCapability.KubernetesCertificateScan}
            />
          )
        },
        {
          title: "命名空间",
          aside: stepAside(
            "The scan reads secrets of type kubernetes.io/tls. The gateway sends Infisical only their certificates, so private keys never reach Infisical.",
            "The service account needs list on secrets in the namespaces it scans, and get on the kube-system namespace, which identifies the cluster.",
            "After each scan, the installation of a renewed secret shows only its current certificate, and the installation of a deleted secret is removed. Namespaces the service account can't list are reported in the scan, and their installations stay as they are."
          ),
          validate: check("namespaces"),
          content: <NamespacesStep {...stepProps} />
        }
      ];
    if (type === PkiDiscoveryType.WindowsServer)
      return [
        {
          title: "主机",
          aside: stepAside("The scan runs from the gateway on each connection."),
          validate: check("hosts"),
          content: (
            <HostsStep
              {...stepProps}
              projectId={projectId}
              app={AppConnection.WinRM}
              connectionLabel="Windows (WinRM)"
              capability={GatewayCapability.WindowsCertificateScan}
            />
          )
        },
        {
          title: "存储",
          aside: stepAside(
            "The scan reads the Local Machine certificate stores. Private keys aren't read or imported, and the installation only records whether a certificate has one.",
            "Stores the connection's account can't open are listed in the scan."
          ),
          validate: check("stores"),
          content: <StoresStep {...stepProps} />
        }
      ];
    return [
      {
        title: "目标",
        aside: stepAside(
          "Each target is checked on every port listed, and any certificate served over TLS is imported with its chain."
        ),
        validate: check("targets"),
        content: <TargetsStep {...stepProps} />
      }
    ];
  };

  const pickType = (next: PkiDiscoveryType) => {
    setType(next);
    if (draft?.discoveryType === next) return;
    const fresh = jobDraft(next);
    setInitial(fresh);
    setDraft(fresh);
    setErrors({});
  };

  const steps: MultiStepStep[] = [
    ...(isEdit
      ? []
      : [
          {
            title: "类型",
            heading: "选择证书的查找位置",
            summary: type ? PKI_DISCOVERY_TYPE_MAP[type].name : undefined,
            disabledReason: type ? undefined : "Choose a discovery type",
            render: ({ next }: { next: () => void }) => (
              <TilePicker
                layout="list"
                searchable={false}
                value={type}
                items={Object.values(PkiDiscoveryType).map((entry) => ({
                  value: entry,
                  title: PKI_DISCOVERY_TYPE_MAP[entry].name,
                  description: PKI_DISCOVERY_TYPE_MAP[entry].description,
                  media: <DiscoveryTypeIcon type={entry} />
                }))}
                onSelect={(value) => {
                  pickType(value as PkiDiscoveryType);
                  next();
                }}
              />
            )
          } satisfies MultiStepStep
        ]),
    ...typeSteps(),
    ...(stepProps && type
      ? [
          {
            title: "详情",
            summary: draft?.name || undefined,
            aside: stepAside("A scheduled job runs again at the interval you choose."),
            validate: check("details"),
            content: <DetailsStep {...stepProps} />
          },
          ...(isEdit
            ? []
            : [
                {
                  title: "审核",
                  aside: stepAside(
                    "You can edit every setting except the discovery type later from the job."
                  ),
                  content: draft ? <ReviewStep draft={draft} /> : null
                }
              ])
        ]
      : [])
  ];

  let completeLabel = "Continue";
  if (isEdit) completeLabel = "Save changes";
  else if (type) completeLabel = "Create job";

  const title = discovery
    ? `Edit ${discovery.name}`
    : `New ${type ? `${PKI_DISCOVERY_TYPE_MAP[type].name.toLowerCase()} ` : ""}discovery job`;

  const stepClose = useMultiStepClose();

  return (
    <>
      <MultiStep
        onCancel={stepClose.onCancel}
        variant="sheet"
        completeVariant={isEdit || type ? "accent" : "primary"}
        layout="aside"
        title={type ? <DiscoveryTypeLabel type={type}>{title}</DiscoveryTypeLabel> : title}
        badges={
          type ? (
            <DocumentationLink href={getDiscoveryDocsUrl(type)} subject="Certificate discovery" />
          ) : undefined
        }
        open
        step={step}
        onStepChange={stepClose.step((next) => {
          if (!isEdit && next === 0) setType(undefined);
          setStep(next);
        })}
        onOpenChange={stepClose.open((next) => {
          if (next) return;
          requestDiscard();
        })}
        description={type ? undefined : "选择证书查找位置。"}
        completeLabel={completeLabel}
        onComplete={async () => {
          if (!draft) return;
          if (discovery)
            await update
              .mutateAsync(updateJobDto(draft, discovery.id))
              .catch(readableFailure("Couldn't update the discovery job."));
          else
            await create
              .mutateAsync(createJobDto(draft, projectId))
              .catch(readableFailure("Couldn't create the discovery job."));
          onClose();
        }}
        steps={steps}
      />
      <DiscardChangesAlertDialog
        {...discardDialogProps}
        title="放弃发现任务？"
        description="您对此发现任务的更改将丢失。"
      />
    </>
  );
};

export const DiscoveryJobSheet = ({
  open,
  projectId,
  discovery,
  onClose
}: {
  open: boolean;
  projectId: string;
  discovery?: TPkiDiscovery;
  onClose: () => void;
}) =>
  open ? (
    <JobSheet
      key={discovery?.id ?? "new"}
      projectId={projectId}
      discovery={discovery}
      onClose={onClose}
    />
  ) : null;
