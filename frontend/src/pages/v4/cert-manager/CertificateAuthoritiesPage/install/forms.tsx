import { type FormEvent, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { DatePicker } from "@infisical/cipher/ui/date-picker";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Stack } from "@infisical/cipher/ui/layout";
import { Select } from "@infisical/cipher/ui/select";
import { Skeleton } from "@infisical/cipher/ui/skeleton";
import { Snippet } from "@infisical/cipher/ui/snippet";
import { Textarea } from "@infisical/cipher/ui/textarea";
import { addDays, format, parseISO } from "date-fns";

import { downloadTxtFile } from "@app/helpers/download";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { caTypeToNameMap } from "@app/hooks/api/ca/constants";
import { CaSigningConfigType, CaStatus, CaType } from "@app/hooks/api/ca/enums";
import { isCompositeAlgorithm } from "@app/hooks/api/certificates/constants";

import { errorMessage, failed, saved } from "../../../access/toast";
import { useConnectionCreateAction } from "../../../components/connection-create-action";
import { providerMedia } from "../../../components/provider-label";
import { useV4Adapter } from "../../../data/adapters";

const PATH_LENGTH_OPTIONS = [-1, 0, 1, 2, 3];

export type InstallFormProps = {
  caId: string;
  projectId: string;
  formId: string;
  onPendingChange: (pending: boolean) => void;
  onDone: () => void;
};

const pathOptions = (values: number[]) =>
  values.map((value) => ({ value: String(value), label: String(value) }));

export const useLockedPathLength = (caId: string) => {
  const { data: ca } = useV4Adapter("certificateAuthorities").useCa({
    caId,
    type: CaType.INTERNAL
  });
  const stored = ca?.type === CaType.INTERNAL ? ca.configuration.maxPathLength : undefined;
  return typeof stored === "number" && stored >= 0 ? stored : undefined;
};

const PathLengthField = ({
  value,
  onChange,
  locked,
  error,
  placeholder
}: {
  value: string;
  onChange: (value: string) => void;
  locked?: number;
  error?: string;
  placeholder?: string;
}) => (
  <Field
    label="路径长度"
    description={
      locked !== undefined
        ? "与此 CA 当前的证书匹配，且无法更改。"
        : "证书链中此 CA 之后可跟随的中间 CA 数量。-1 表示不限制。"
    }
    error={error}
  >
    <Select
      aria-label="路径长度"
      value={value}
      placeholder={placeholder}
      invalid={Boolean(error)}
      disabled={locked !== undefined}
      options={pathOptions(locked !== undefined ? [locked] : PATH_LENGTH_OPTIONS)}
      onValueChange={(next) => next && onChange(next)}
    />
  </Field>
);

const submitWith =
  (run: () => Promise<boolean>, onPendingChange: (pending: boolean) => void) =>
  async (event: FormEvent) => {
    event.preventDefault();
    onPendingChange(true);
    await run().finally(() => onPendingChange(false));
  };

const isValidDate = (value: string) => Boolean(value) && !Number.isNaN(new Date(value).getTime());

const middleDate = (end: string) =>
  format(new Date((Date.now() + new Date(end).getTime()) / 2), "yyyy-MM-dd");

export const InternalInstallForm = ({
  caId,
  projectId,
  formId,
  onPendingChange,
  onDone
}: InstallFormProps) => {
  const adapter = useV4Adapter("certificateAuthorities");
  const { data: ca } = adapter.useCa({ caId, type: CaType.INTERNAL });
  const {
    data: cas = [],
    isPending,
    error: loadError
  } = adapter.useProjectCas({
    projectId,
    status: CaStatus.ACTIVE
  });
  const generate = adapter.useGenerateCaCertificate();
  const isCompositeCa = Boolean(
    ca?.type === CaType.INTERNAL && isCompositeAlgorithm(ca.configuration.keyAlgorithm)
  );
  const parents = cas.filter(
    (entry) =>
      entry.id !== caId &&
      entry.status === CaStatus.ACTIVE &&
      entry.maxPathLength &&
      (!isCompositeCa || isCompositeAlgorithm(entry.keyAlgorithm))
  );
  const [parentCaId, setParentCaId] = useState("");
  const parent = parents.find((entry) => entry.id === parentCaId) ?? parents[0];
  const parentMax = parent?.maxPathLength ?? 0;
  const [notAfter, setNotAfter] = useState<string>();
  const [maxPathLength, setMaxPathLength] = useState<string>();
  const [errors, setErrors] = useState<{ parent?: string; notAfter?: string }>({});
  const validUntil = notAfter ?? (parent?.notAfter ? middleDate(parent.notAfter) : "");
  const pathLength = maxPathLength ?? String(parentMax === -1 ? 3 : Math.max(parentMax - 1, 0));
  const pathChoices =
    parentMax === -1 ? PATH_LENGTH_OPTIONS : Array.from({ length: parentMax }, (_, index) => index);

  const emptyParentsDescription = isCompositeCa
    ? "A composite CA needs a composite parent CA. Create a composite root CA first."
    : "No active CA can sign this one. Create a root CA first.";

  return (
    <form
      id={formId}
      noValidate
      onSubmit={submitWith(async () => {
        const next = {
          parent: parent ? undefined : "Select a parent CA",
          notAfter: isValidDate(validUntil) ? undefined : "Enter a valid date"
        };
        setErrors(next);
        if (next.parent || next.notAfter || !parent) return false;
        try {
          await generate.mutateAsync({
            caId,
            parentCaId: parent.id,
            maxPathLength: Number(pathLength),
            notAfter: validUntil,
            notBefore: new Date().toISOString()
          });
        } catch (error) {
          failed("Failed to install the CA certificate", error);
          return false;
        }
        saved("Certificate installed for the intermediate CA");
        onDone();
        return true;
      }, onPendingChange)}
    >
      <Stack gap={16}>
        <Field
          label="上级 CA"
          error={
            errors.parent ??
            (loadError ? "Couldn't load the CAs that can sign this one" : undefined)
          }
          description={
            !isPending && !loadError && parents.length === 0 ? emptyParentsDescription : undefined
          }
        >
          {isPending ? (
            <Skeleton height={32} />
          ) : (
            <Combobox
              label="上级 CA"
              placeholder="选择父级 CA"
              value={parent?.id ?? ""}
              invalid={Boolean(errors.parent)}
              options={parents.map((entry) => ({
                value: entry.id,
                label: entry.name,
                description: `${caTypeToNameMap[entry.type]}: ${entry.dn}`
              }))}
              onValueChange={(next) => {
                setParentCaId(next);
                setNotAfter(undefined);
                setMaxPathLength(undefined);
              }}
            />
          )}
        </Field>
        <Field label="有效期至" error={errors.notAfter}>
          <DatePicker
            value={validUntil ? parseISO(validUntil) : undefined}
            disabled={[
              { before: addDays(new Date(), 1) },
              ...(parent?.notAfter ? [{ after: parseISO(parent.notAfter) }] : [])
            ]}
            onValueChange={(date) => setNotAfter(date ? format(date, "yyyy-MM-dd") : "")}
          />
        </Field>
        <Field label="路径长度">
          <Combobox
            label="路径长度"
            value={pathLength}
            options={pathOptions(pathChoices)}
            onValueChange={setMaxPathLength}
          />
        </Field>
      </Stack>
    </form>
  );
};

export const ManualInstallForm = ({ caId, formId, onPendingChange, onDone }: InstallFormProps) => {
  const adapter = useV4Adapter("certificateAuthorities");
  const locked = useLockedPathLength(caId);
  const [chosenPathLength, setChosenPathLength] = useState("");
  const maxPathLength = locked !== undefined ? String(locked) : chosenPathLength;
  const [certificate, setCertificate] = useState("");
  const [certificateChain, setCertificateChain] = useState("");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const {
    data: csr,
    isPending: csrPending,
    error: csrError
  } = adapter.useCaCsr(caId, locked !== undefined ? undefined : Number(maxPathLength), {
    enabled: maxPathLength !== ""
  });
  const importCertificate = adapter.useImportCaCertificate();

  return (
    <form
      id={formId}
      noValidate
      onSubmit={submitWith(async () => {
        const next = {
          maxPathLength: maxPathLength ? undefined : "Select a path length",
          certificate: certificate.trim() ? undefined : "Paste the signed certificate",
          certificateChain: certificateChain.trim() ? undefined : "Paste the certificate chain"
        };
        setErrors(next);
        if (Object.values(next).some(Boolean) || !csr) return false;
        try {
          await importCertificate.mutateAsync({ caId, certificate, certificateChain });
        } catch (error) {
          failed("Failed to install the CA certificate", error);
          return false;
        }
        saved("Certificate installed for the CA");
        onDone();
        return true;
      }, onPendingChange)}
    >
      <Stack gap={16}>
        <PathLengthField
          value={maxPathLength}
          onChange={setChosenPathLength}
          locked={locked}
          error={errors.maxPathLength}
          placeholder="选择路径长度"
        />
        {maxPathLength !== "" && (
          <Field
            label="证书签名请求"
            description="使用您自己的 CA 对其签名，然后将结果粘贴到下方。"
            wide
            help={
              <Button
                variant="ghost"
                size="icon"
                icon="download"
                iconOnly
                disabledReason={csr ? undefined : "The CSR is still being generated"}
                onClick={() => csr && downloadTxtFile("csr.pem", csr)}
              >
                下载 CSR
              </Button>
            }
          >
            {csr && (
              <Snippet
                label="证书签名请求"
                copyLabel="Copy CSR"
                value={csr}
                maxLines={6}
                size="sm"
              />
            )}
            {!csr && csrPending && <Skeleton height={96} />}
            {!csr && !csrPending && csrError ? (
              <Alert tone="bad">
                {errorMessage(csrError) ?? "无法生成 CSR。"}
              </Alert>
            ) : null}
          </Field>
        )}
        <Field label="证书正文" error={errors.certificate} wide>
          <Textarea
            mono
            rows={6}
            value={certificate}
            placeholder="PEM 编码的证书"
            aria-invalid={Boolean(errors.certificate) || undefined}
            onChange={(event) => setCertificate(event.target.value)}
          />
        </Field>
        <Field label="证书链" error={errors.certificateChain} wide>
          <Textarea
            mono
            rows={6}
            value={certificateChain}
            placeholder="PEM 编码的证书链"
            aria-invalid={Boolean(errors.certificateChain) || undefined}
            onChange={(event) => setCertificateChain(event.target.value)}
          />
        </Field>
      </Stack>
    </form>
  );
};

export const ConnectionField = ({
  app,
  projectId,
  label,
  value,
  error,
  description,
  disabled,
  onChange
}: {
  app: AppConnection;
  projectId: string;
  label: string;
  value: string;
  error?: string;
  description?: string;
  disabled?: boolean;
  onChange: (id: string) => void;
}) => {
  const { data: connections = [], isPending } = useV4Adapter(
    "certificateAuthorities"
  ).useAvailableConnections(app, projectId);
  const create = useConnectionCreateAction(projectId, {
    app,
    onCreated: (connection) => onChange(connection.id)
  });
  return (
    <>
      <Field label={label} description={description} error={error}>
        <Combobox
          label={label}
          value={value}
          disabled={disabled}
          loading={isPending}
          invalid={Boolean(error)}
          placeholder="选择连接"
          emptyText="暂无连接。"
          options={[
            ...connections,
            ...create.created.filter((entry) => !connections.some(({ id }) => id === entry.id))
          ].map((connection) => ({
            value: connection.id,
            label: connection.name,
            media: providerMedia("app-connection", app)
          }))}
          footer={disabled ? undefined : create.footer}
          onValueChange={onChange}
        />
      </Field>
      {create.sheet}
    </>
  );
};

const validityError = (value: string) =>
  value && (!Number.isInteger(Number(value)) || Number(value) < 1)
    ? "Must be at least 1 day"
    : undefined;

const useAutomatedInstall = (
  caId: string,
  type: CaSigningConfigType,
  install: (dto: { caId: string; maxPathLength?: number }) => Promise<unknown>,
  provider: string
) => {
  const adapter = useV4Adapter("certificateAuthorities");
  const { data: existing } = adapter.useCaSigningConfig(caId, { enabled: Boolean(caId) });
  const create = adapter.useCreateCaSigningConfig();
  const update = adapter.useUpdateCaSigningConfig();
  return async (
    appConnectionId: string,
    destinationConfig: Record<string, unknown>,
    maxPathLength: string
  ) => {
    try {
      if (existing?.type === type)
        await update.mutateAsync({ caId, appConnectionId, destinationConfig });
      else await create.mutateAsync({ caId, type, appConnectionId, destinationConfig });
      await install({ caId, maxPathLength: Number(maxPathLength) });
    } catch (error) {
      failed(`Failed to install the certificate via ${provider}`, error);
      return false;
    }
    saved("Certificate installation queued");
    return true;
  };
};

const usePathLength = (caId: string) => {
  const locked = useLockedPathLength(caId);
  const [chosen, setChosen] = useState("-1");
  return { locked, value: locked !== undefined ? String(locked) : chosen, setValue: setChosen };
};

export const VenafiInstallForm = ({
  caId,
  projectId,
  formId,
  onPendingChange,
  onDone
}: InstallFormProps) => {
  const adapter = useV4Adapter("certificateAuthorities");
  const install = adapter.useInstallCaCertificateVenafi();
  const run = useAutomatedInstall(caId, CaSigningConfigType.VENAFI, install.mutateAsync, "Venafi");
  const [appConnectionId, setAppConnectionId] = useState("");
  const [applicationId, setApplicationId] = useState("");
  const [issuingTemplateId, setIssuingTemplateId] = useState("");
  const [validityPeriod, setValidityPeriod] = useState("");
  const path = usePathLength(caId);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const { data: applications = [], isPending: applicationsPending } = adapter.useVenafiApplications(
    appConnectionId,
    { enabled: Boolean(appConnectionId) }
  );
  const { data: templates = [], isPending: templatesPending } = adapter.useVenafiIssuingTemplates(
    appConnectionId,
    applicationId,
    { enabled: Boolean(appConnectionId && applicationId) }
  );

  return (
    <form
      id={formId}
      noValidate
      onSubmit={submitWith(async () => {
        const next = {
          appConnectionId: appConnectionId ? undefined : "Select a Venafi connection",
          applicationId: applicationId ? undefined : "Select an application",
          issuingTemplateId: issuingTemplateId ? undefined : "Select an issuing template",
          validityPeriod: validityError(validityPeriod)
        };
        setErrors(next);
        if (Object.values(next).some(Boolean)) return false;
        const ok = await run(
          appConnectionId,
          {
            applicationId,
            issuingTemplateId,
            ...(validityPeriod && { validityPeriod: Number(validityPeriod) })
          },
          path.value
        );
        if (ok) onDone();
        return ok;
      }, onPendingChange)}
    >
      <Stack gap={16}>
        <ConnectionField
          app={AppConnection.Venafi}
          projectId={projectId}
          label="Venafi 连接"
          value={appConnectionId}
          error={errors.appConnectionId}
          onChange={(id) => {
            setAppConnectionId(id);
            setApplicationId("");
            setIssuingTemplateId("");
          }}
        />
        <Field label="应用" error={errors.applicationId}>
          <Combobox
            label="应用"
            value={applicationId}
            disabled={!appConnectionId}
            loading={Boolean(appConnectionId) && applicationsPending}
            invalid={Boolean(errors.applicationId)}
            placeholder={appConnectionId ? "选择应用" : "请先选择一个连接"}
            options={applications.map((entry) => ({ value: entry.id, label: entry.name }))}
            onValueChange={(next) => {
              setApplicationId(next);
              setIssuingTemplateId("");
            }}
          />
        </Field>
        <Field label="签发模板" error={errors.issuingTemplateId}>
          <Combobox
            label="签发模板"
            value={issuingTemplateId}
            disabled={!applicationId}
            loading={Boolean(applicationId) && templatesPending}
            invalid={Boolean(errors.issuingTemplateId)}
            placeholder={
              applicationId ? "选择签发模板" : "请先选择一个应用"
            }
            options={templates.map((entry) => ({ value: entry.id, label: entry.name }))}
            onValueChange={setIssuingTemplateId}
          />
        </Field>
        <Field
          label="有效期（天）"
          optional
          description="证书的有效天数。"
          error={errors.validityPeriod}
        >
          <Input
            type="number"
            min={1}
            value={validityPeriod}
            placeholder="365"
            invalid={Boolean(errors.validityPeriod)}
            onChange={(event) => setValidityPeriod(event.target.value)}
          />
        </Field>
        <PathLengthField value={path.value} onChange={path.setValue} locked={path.locked} />
      </Stack>
    </form>
  );
};

export const AzureAdcsInstallForm = ({
  caId,
  projectId,
  formId,
  onPendingChange,
  onDone
}: InstallFormProps) => {
  const adapter = useV4Adapter("certificateAuthorities");
  const install = adapter.useInstallCaCertificateAdcs();
  const run = useAutomatedInstall(
    caId,
    CaSigningConfigType.AZURE_ADCS,
    install.mutateAsync,
    "Azure AD CS"
  );
  const [appConnectionId, setAppConnectionId] = useState("");
  const [template, setTemplate] = useState("");
  const [validityPeriod, setValidityPeriod] = useState("");
  const path = usePathLength(caId);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const { data: templates = [], isPending: templatesPending } = adapter.useAzureAdcsTemplates(
    appConnectionId,
    { enabled: Boolean(appConnectionId) }
  );

  return (
    <form
      id={formId}
      noValidate
      onSubmit={submitWith(async () => {
        const next = {
          appConnectionId: appConnectionId ? undefined : "Select an Azure AD CS connection",
          template: template ? undefined : "Select a certificate template",
          validityPeriod: validityError(validityPeriod)
        };
        setErrors(next);
        if (Object.values(next).some(Boolean)) return false;
        const ok = await run(
          appConnectionId,
          { template, ...(validityPeriod && { validityPeriod: Number(validityPeriod) }) },
          path.value
        );
        if (ok) onDone();
        return ok;
      }, onPendingChange)}
    >
      <Stack gap={16}>
        <ConnectionField
          app={AppConnection.AzureADCS}
          projectId={projectId}
          label="Azure AD CS 连接"
          value={appConnectionId}
          error={errors.appConnectionId}
          onChange={(id) => {
            setAppConnectionId(id);
            setTemplate("");
          }}
        />
        <Field label="证书模板" error={errors.template}>
          <Combobox
            label="证书模板"
            value={template}
            disabled={!appConnectionId}
            loading={Boolean(appConnectionId) && templatesPending}
            invalid={Boolean(errors.template)}
            placeholder={appConnectionId ? "选择模板" : "请先选择一个连接"}
            options={templates.map((entry) => ({ value: entry, label: entry }))}
            onValueChange={setTemplate}
          />
        </Field>
        <Field
          label="有效期（天）"
          optional
          description="证书的有效天数。"
          error={errors.validityPeriod}
        >
          <Input
            type="number"
            min={1}
            value={validityPeriod}
            placeholder="365"
            invalid={Boolean(errors.validityPeriod)}
            onChange={(event) => setValidityPeriod(event.target.value)}
          />
        </Field>
        <PathLengthField value={path.value} onChange={path.setValue} locked={path.locked} />
      </Stack>
    </form>
  );
};

export const AdcsNativeInstallForm = ({
  caId,
  projectId,
  formId,
  onPendingChange,
  onDone
}: InstallFormProps) => {
  const adapter = useV4Adapter("certificateAuthorities");
  const install = adapter.useInstallCaCertificateAdcsNative();
  const run = useAutomatedInstall(caId, CaSigningConfigType.ADCS, install.mutateAsync, "ADCS");
  const [appConnectionId, setAppConnectionId] = useState("");
  const [template, setTemplate] = useState("");
  const path = usePathLength(caId);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const { data: templates = [], isPending: templatesPending } = adapter.useAdcsTemplates(
    appConnectionId,
    { enabled: Boolean(appConnectionId) }
  );
  const loadingTemplates = Boolean(appConnectionId) && templatesPending;

  return (
    <form
      id={formId}
      noValidate
      onSubmit={submitWith(async () => {
        const next = {
          appConnectionId: appConnectionId ? undefined : "Select a Microsoft ADCS connection",
          template: template.trim() ? undefined : "Enter a certificate template"
        };
        setErrors(next);
        if (Object.values(next).some(Boolean)) return false;
        const ok = await run(appConnectionId, { template: template.trim() }, path.value);
        if (ok) onDone();
        return ok;
      }, onPendingChange)}
    >
      <Stack gap={16}>
        <ConnectionField
          app={AppConnection.ADCS}
          projectId={projectId}
          label="Microsoft ADCS 连接"
          value={appConnectionId}
          error={errors.appConnectionId}
          onChange={(id) => {
            setAppConnectionId(id);
            setTemplate("");
          }}
        />
        {templates.length > 0 || loadingTemplates ? (
          <Field label="证书模板" error={errors.template}>
            <Combobox
              label="证书模板"
              value={template}
              disabled={loadingTemplates}
              loading={loadingTemplates}
              invalid={Boolean(errors.template)}
              placeholder={loadingTemplates ? "正在加载模板" : "选择模板"}
              options={templates.map((entry) => ({ value: entry.name, label: entry.name }))}
              onValueChange={setTemplate}
            />
          </Field>
        ) : (
          <Field
            label="证书模板"
            description="下级 CA 模板名称，例如 SubCA。"
            error={errors.template}
          >
            <Input
              value={template}
              placeholder="子 CA"
              invalid={Boolean(errors.template)}
              onChange={(event) => setTemplate(event.target.value)}
            />
          </Field>
        )}
        <PathLengthField value={path.value} onChange={path.setValue} locked={path.locked} />
      </Stack>
    </form>
  );
};
