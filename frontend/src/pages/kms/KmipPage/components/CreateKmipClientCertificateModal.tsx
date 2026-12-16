import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CircleHelpIcon, CopyIcon, InfoIcon } from "lucide-react";
import { z } from "zod";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import {
  Button,
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  IconButton,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  TextArea,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import {
  certKeyAlgorithms,
  certKeyAlgorithmToNameMap,
  isPqcAlgorithm
} from "@app/hooks/api/certificates/constants";
import { CertKeyAlgorithm } from "@app/hooks/api/certificates/enums";
import { useGenerateKmipClientCertificate } from "@app/hooks/api/kmip";
import { KmipClientCertificate, TKmipClient } from "@app/hooks/api/kmip/types";

enum RequestMethod {
  MANAGED = "managed",
  CSR = "csr"
}

const baseSchema = z.object({
  ttl: z.string().min(1, "TTL 为必填项")
});

const csrSchema = baseSchema.extend({
  requestMethod: z.literal(RequestMethod.CSR),
  csr: z.string().min(1, "必须填写 CSR")
});

const managedSchema = baseSchema.extend({
  requestMethod: z.literal(RequestMethod.MANAGED),
  keyAlgorithm: z.nativeEnum(CertKeyAlgorithm)
});

const formSchema = z.discriminatedUnion("requestMethod", [csrSchema, managedSchema]);

export type FormData = z.infer<typeof formSchema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  kmipClient?: TKmipClient | null;
  displayNewClientCertificate: (certificate: KmipClientCertificate) => void;
};

type FormProps = Pick<Props, "kmipClient" | "displayNewClientCertificate"> & {
  onComplete: () => void;
};

const KmipClientCertificateForm = ({
  displayNewClientCertificate,
  kmipClient,
  onComplete
}: FormProps) => {
  const { mutateAsync: createKmipClientCertificate } = useGenerateKmipClientCertificate();

  const {
    control,
    handleSubmit,
    watch,
    formState: { isSubmitting }
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      requestMethod: RequestMethod.MANAGED,
      keyAlgorithm: CertKeyAlgorithm.RSA_2048,
      ttl: ""
    }
  });

  const requestMethod = watch("requestMethod");

  const handleKmipClientSubmit = async (payload: FormData) => {
    if (!kmipClient) {
      return;
    }

    try {
      const certificate = await createKmipClientCertificate({
        ttl: payload.ttl,
        clientId: kmipClient.id,
        ...(payload.requestMethod === RequestMethod.CSR
          ? { csr: payload.csr }
          : { keyAlgorithm: payload.keyAlgorithm })
      });

      createNotification({
        text: `已成功 ${payload.requestMethod === RequestMethod.CSR ? "signed" : "generated"} KMIP 客户端证书`,
        type: "success"
      });

      displayNewClientCertificate(certificate);
      onComplete();
    } catch (error) {
      createNotification({
        text: `创建证书失败：${(error as Error)?.message || "Unknown error"}`,
        type: "error"
      });
    }
  };

  const handleCopyToClipboard = async (text: string, label: string) => {
    if (!(await copyToClipboardOrNotify(text))) return;
    createNotification({
      text: `已将 ${label} 复制到剪贴板`,
      type: "success"
    });
  };

  return (
    <form onSubmit={handleSubmit(handleKmipClientSubmit)} className="flex min-h-0 flex-1 flex-col">
      <div className="thin-scrollbar flex-1 space-y-4 overflow-y-auto p-4">
        <Controller
          control={control}
          name="requestMethod"
          render={({ field: { onChange, value } }) => (
            <Field>
              <div className="flex items-center gap-2">
                <FieldLabel htmlFor="kmip-cert-method">请求方法</FieldLabel>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button type="button" aria-label="关于请求方法">
                      <CircleHelpIcon className="size-3.5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <div className="max-w-72 space-y-2">
                      <p>
                        <strong>托管：</strong> Infisical 会为您生成并管理私钥。
                      </p>
                      <p>
                        <strong>CSR：</strong> 提供您自己的证书签名请求。当您的设备（例如 Dell iDRAC）自行生成私钥时使用此选项。
                      </p>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </div>
              <Select value={value} onValueChange={(val) => onChange(val as RequestMethod)}>
                <SelectTrigger id="kmip-cert-method" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={RequestMethod.MANAGED}>已管理</SelectItem>
                  <SelectItem value={RequestMethod.CSR}>
                    证书签名请求 (CSR)
                  </SelectItem>
                </SelectContent>
              </Select>
            </Field>
          )}
        />

        <Controller
          control={control}
          name="ttl"
          render={({ field, fieldState: { error } }) => (
            <Field data-invalid={Boolean(error)}>
              <FieldLabel htmlFor="kmip-cert-ttl">
                TTL{" "}
                <span aria-hidden className="text-danger">
                  *
                </span>
              </FieldLabel>
              <Input
                {...field}
                id="kmip-cert-ttl"
                placeholder="2 days, 1d, 2h, 1y, ..."
                aria-required
                isError={Boolean(error)}
              />
              <FieldError>{error?.message}</FieldError>
            </Field>
          )}
        />

        {requestMethod === RequestMethod.MANAGED && (
          <Controller
            control={control}
            name="keyAlgorithm"
            defaultValue={CertKeyAlgorithm.RSA_2048}
            render={({ field: { onChange, value }, fieldState: { error } }) => (
              <Field data-invalid={Boolean(error)}>
                <FieldLabel htmlFor="kmip-cert-algorithm">密钥算法</FieldLabel>
                <Select value={value} onValueChange={onChange}>
                  <SelectTrigger
                    id="kmip-cert-algorithm"
                    className="w-full"
                    isError={Boolean(error)}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {certKeyAlgorithms
                      .filter(({ value: algorithm }) => !isPqcAlgorithm(algorithm))
                      .map(({ label, value: algorithm }) => (
                        <SelectItem value={String(algorithm || "")} key={label}>
                          {certKeyAlgorithmToNameMap[algorithm] || label}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <FieldDescription>
                  此处定义用于签名客户端证书的密钥算法。
                </FieldDescription>
                <FieldError>{error?.message}</FieldError>
              </Field>
            )}
          />
        )}

        {requestMethod === RequestMethod.CSR && (
          <>
            <Controller
              control={control}
              name="csr"
              render={({ field, fieldState: { error } }) => (
                <Field data-invalid={Boolean(error)}>
                  <FieldLabel htmlFor="kmip-cert-csr">
                    证书签名请求 (CSR){" "}
                    <span aria-hidden className="text-danger">
                      *
                    </span>
                  </FieldLabel>
                  <TextArea
                    {...field}
                    id="kmip-cert-csr"
                    aria-required
                    isError={Boolean(error)}
                    spellCheck={false}
                    placeholder={
                      "-----BEGIN CERTIFICATE REQUEST-----\n" +
                      "MIIByDCCAU4CAQAwfjELMAkGA1UEBhMCVVMx...\n" +
                      "-----END CERTIFICATE REQUEST-----"
                    }
                    rows={8}
                    className="font-mono"
                  />
                  <FieldError>{error?.message}</FieldError>
                </Field>
              )}
            />

            {kmipClient && (
              <div className="rounded-md border border-border bg-container p-4">
                <div className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
                  <InfoIcon className="size-4" />
                  证书主体值
                </div>
                <p className="mb-3 text-xs text-label">
                  签名证书将使用以下固定的 CN 和 OU 值。如果您的设备在生成 CSR 时要求指定主题值，请使用以下值。
                </p>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 rounded bg-card px-3 py-2">
                    <div>
                      <div className="text-xs text-muted">CN（通用名称）= KMIP 客户端 ID</div>
                      <div className="font-mono text-sm break-all text-foreground">
                        {kmipClient.id}
                      </div>
                    </div>
                    <IconButton
                      aria-label="复制客户端 ID"
                      variant="ghost"
                      size="sm"
                      type="button"
                      onClick={() => handleCopyToClipboard(kmipClient.id, "Client ID")}
                    >
                      <CopyIcon />
                    </IconButton>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded bg-card px-3 py-2">
                    <div>
                      <div className="text-xs text-muted">
                        OU（组织单位）= 项目 ID
                      </div>
                      <div className="font-mono text-sm break-all text-foreground">
                        {kmipClient.projectId}
                      </div>
                    </div>
                    <IconButton
                      aria-label="复制项目 ID"
                      variant="ghost"
                      size="sm"
                      type="button"
                      onClick={() => handleCopyToClipboard(kmipClient.projectId, "Project ID")}
                    >
                      <CopyIcon />
                    </IconButton>
                  </div>
                </div>
                <p className="mt-3 text-xs text-muted">
                  注意：您 CSR 中的任何 O（组织）、L（城市/地区）、ST（省/州）或 C（国家/地区）值都将包含在证书中。
                </p>
              </div>
            )}
          </>
        )}
      </div>
      <SheetFooter className="justify-end border-t">
        <SheetClose asChild>
          <Button variant="ghost" type="button">
            取消
          </Button>
        </SheetClose>
        <Button variant="project" type="submit" isPending={isSubmitting} isDisabled={isSubmitting}>
          {requestMethod === RequestMethod.CSR ? "签发证书" : "生成证书"}
        </Button>
      </SheetFooter>
    </form>
  );
};

export const CreateKmipClientCertificateModal = ({
  isOpen,
  onOpenChange,
  kmipClient,
  displayNewClientCertificate
}: Props) => {
  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent
        onOpenAutoFocus={(event) => {
          const ttlInput = (event.currentTarget as HTMLElement).querySelector<HTMLInputElement>(
            "#kmip-cert-ttl"
          );
          if (ttlInput) {
            event.preventDefault();
            ttlInput.focus();
          }
        }}
      >
        <SheetHeader>
          <SheetTitle>KMIP 客户端证书</SheetTitle>
          <SheetDescription>
            为此客户端生成私钥或签名证书签名请求。
          </SheetDescription>
        </SheetHeader>
        {isOpen && (
          <KmipClientCertificateForm
            key={kmipClient?.id}
            onComplete={() => onOpenChange(false)}
            displayNewClientCertificate={displayNewClientCertificate}
            kmipClient={kmipClient}
          />
        )}
      </SheetContent>
    </Sheet>
  );
};
