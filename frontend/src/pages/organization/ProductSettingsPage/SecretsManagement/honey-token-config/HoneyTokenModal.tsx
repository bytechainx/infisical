import crypto from "crypto";
import { useEffect, useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ClipboardCheckIcon, Copy, Eye, EyeOff, Terminal } from "lucide-react";
import { z } from "zod";

import { copyToClipboardOrNotify, createNotification } from "@app/components/notifications";
import { OrgPermissionCan } from "@app/components/permissions";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Button,
  ButtonGroup,
  Combobox,
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  IconButton,
  Input,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@app/components/v3";
import { OrgPermissionHoneyTokenActions, OrgPermissionSubjects } from "@app/context";
import { AWS_REGIONS } from "@app/helpers/appConnections";
import { useTimedReset, useToggle } from "@app/hooks";
import { AppConnection } from "@app/hooks/api/appConnections/enums";
import { useListAppConnections } from "@app/hooks/api/appConnections/queries";
import {
  HoneyTokenType,
  useGetHoneyTokenConfig,
  useTestHoneyTokenConnection,
  useUpsertHoneyTokenConfig
} from "@app/hooks/api/honeyToken";
import { slugSchema } from "@app/lib/schemas";

const CF_TEMPLATE_URL =
  "https://infisical-static-assets.s3.us-east-1.amazonaws.com/honey-tokens/honey-tokens-v1.yaml";

const DEFAULT_STACK_NAME = "infisical-honey-tokens";
const DEFAULT_AWS_REGION = "us-east-1";
const WEBHOOK_SIGNING_KEY_BYTES = 32;

const validAwsRegionSlugs = new Set(AWS_REGIONS.map((r) => r.slug));

const isValidAwsRegion = (region: string) => validAwsRegionSlugs.has(region);

const schema = z.object({
  connectionId: z.string().min(1, "AWS 连接为必填项"),
  webhookSigningKey: z
    .string()
    .min(1, "Webhook 签名密钥为必填项")
    .regex(/^[a-fA-F0-9]+$/, "签名密钥必须为十六进制字符串"),
  stackName: slugSchema({ max: 128, field: "stackName" }),
  awsRegion: z
    .string()
    .trim()
    .min(1, "AWS 区域为必填项")
    .refine(isValidAwsRegion, "无效的 AWS 区域")
});

type FormData = z.infer<typeof schema>;

type Props = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const HoneyTokenModal = ({ isOpen, onOpenChange }: Props) => {
  const [isTokenVisible, setIsTokenVisible] = useToggle(false);
  const [, isTokenCopied, setTokenCopied] = useTimedReset<boolean>({ initialState: false });
  const [, isCommandCopied, setCommandCopied] = useTimedReset<boolean>({ initialState: false });

  const { data: appConnections = [], isPending: isLoadingConnections } = useListAppConnections();
  const { data: existingConfig } = useGetHoneyTokenConfig(HoneyTokenType.AWS, {
    retry: false
  });
  const { mutateAsync: upsertConfig, isPending: isSaving } = useUpsertHoneyTokenConfig();
  const { mutateAsync: testConnection, isPending: isTestingConnection } =
    useTestHoneyTokenConnection();

  const hasSavedConfig = Boolean(existingConfig?.id);

  const awsConnections = useMemo(
    () => appConnections.filter((conn) => conn.app === AppConnection.AWS && conn.projectId == null),
    [appConnections]
  );

  const webhookUrl = useMemo(() => {
    const { protocol, host } = window.location;
    return `${protocol}//${host}/api/v1/honey-tokens/${HoneyTokenType.AWS}/trigger`;
  }, []);

  const { control, handleSubmit, watch, reset } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      connectionId: "",
      webhookSigningKey: "",
      stackName: DEFAULT_STACK_NAME,
      awsRegion: DEFAULT_AWS_REGION
    }
  });

  useEffect(() => {
    if (!existingConfig?.decryptedConfig) return;

    reset({
      connectionId: existingConfig.connectionId ?? "",
      webhookSigningKey: existingConfig.decryptedConfig.webhookSigningKey,
      stackName: existingConfig.decryptedConfig.stackName ?? DEFAULT_STACK_NAME,
      awsRegion: existingConfig.decryptedConfig.awsRegion ?? DEFAULT_AWS_REGION
    });
  }, [existingConfig, reset]);

  useEffect(() => {
    if (!isOpen) return;

    if (existingConfig?.decryptedConfig) {
      reset({
        connectionId: existingConfig.connectionId ?? "",
        webhookSigningKey: existingConfig.decryptedConfig.webhookSigningKey,
        stackName: existingConfig.decryptedConfig.stackName ?? DEFAULT_STACK_NAME,
        awsRegion: existingConfig.decryptedConfig.awsRegion ?? DEFAULT_AWS_REGION
      });
    } else {
      reset({
        connectionId: "",
        webhookSigningKey: crypto.randomBytes(WEBHOOK_SIGNING_KEY_BYTES).toString("hex"),
        stackName: DEFAULT_STACK_NAME,
        awsRegion: DEFAULT_AWS_REGION
      });
    }
  }, [isOpen]);

  const webhookSigningKey = watch("webhookSigningKey");
  const stackName = watch("stackName");
  const awsRegion = watch("awsRegion");

  const cfCommand = useMemo(
    () =>
      [
        "aws cloudformation create-stack \\",
        `  --region '${awsRegion || DEFAULT_AWS_REGION}' \\`,
        `  --stack-name '${stackName || DEFAULT_STACK_NAME}' \\`,
        `  --template-url '${CF_TEMPLATE_URL}' \\`,
        "  --capabilities CAPABILITY_NAMED_IAM \\",
        "  --parameters \\",
        `    ParameterKey=WebhookUrl,ParameterValue='${webhookUrl}' \\`,
        `    ParameterKey=WebhookSigningKey,ParameterValue='${webhookSigningKey}'`
      ].join("\n"),
    [awsRegion, stackName, webhookSigningKey, webhookUrl]
  );

  const saveConfig = async (data: FormData) =>
    upsertConfig({
      type: HoneyTokenType.AWS,
      connectionId: data.connectionId,
      config: {
        webhookSigningKey: data.webhookSigningKey,
        stackName: data.stackName,
        awsRegion: data.awsRegion
      }
    });

  const onNext = async (data: FormData) => {
    await saveConfig(data);
    createNotification({
      text: "设置已保存。请部署 CloudFormation 堆栈，然后点击“保存”。",
      type: "success"
    });
  };

  const onSave = async (data: FormData) => {
    try {
      await saveConfig(data);
      const result = await testConnection(HoneyTokenType.AWS);
      if (!result.isConnected) {
        createNotification({
          text: result.status
            ? `堆栈“${result.stackName}”尚未就绪（状态：${result.status}）。`
            : `未找到堆栈“${result.stackName}”。请先部署该堆栈。`,
          type: "error"
        });
        return;
      }
      createNotification({
        text: "蜜罐令牌设置已成功保存",
        type: "success"
      });
      onOpenChange(false);
    } catch {
      createNotification({
        text: "保存蜜罐令牌设置失败",
        type: "error"
      });
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-2xl">
        <form
          onSubmit={handleSubmit(hasSavedConfig ? onSave : onNext)}
          className="flex h-full min-h-0 flex-col"
        >
          <SheetHeader>
            <SheetTitle>配置 AWS 蜜罐令牌</SheetTitle>
            <SheetDescription>
              在您的 AWS 账户中植入诱饵 IAM 凭据。每次发生访问尝试时，Infisical 都会发出告警。
            </SheetDescription>
          </SheetHeader>

          <div className="thin-scrollbar flex-1 overflow-y-auto p-4">
            <FieldGroup>
              <Controller
                control={control}
                name="connectionId"
                render={({ field, fieldState: { error } }) => {
                  const selectedConnection = awsConnections.find((conn) => conn.id === field.value);

                  return (
                    <Field>
                      <FieldLabel htmlFor="honey-token-app-connection">应用连接</FieldLabel>
                      <Combobox
                        id="honey-token-app-connection"
                        value={selectedConnection || null}
                        isClearable={false}
                        onValueChange={(connection) => field.onChange(connection.id)}
                        isError={Boolean(error)}
                        isLoading={isLoadingConnections}
                        options={awsConnections}
                        placeholder="选择 AWS 应用连接..."
                        getOptionLabel={(option) => option.name}
                        getOptionValue={(option) => option.id}
                        getOptionKeywords={(option) => [option.id]}
                      />
                      <FieldError errors={[error]} />
                    </Field>
                  );
                }}
              />

              <Controller
                control={control}
                name="webhookSigningKey"
                render={({ field, fieldState: { error } }) => (
                  <Field>
                    <FieldLabel>Webhook 签名密钥</FieldLabel>
                    <ButtonGroup className="w-full">
                      <Input
                        {...field}
                        type={isTokenVisible ? "text" : "password"}
                        placeholder="输入 Webhook 签名密钥..."
                        isError={Boolean(error)}
                        readOnly={hasSavedConfig}
                        className="font-mono"
                      />
                      <IconButton
                        aria-label="切换签名密钥可见性"
                        variant="outline"
                        onClick={() => setIsTokenVisible.toggle()}
                      >
                        {isTokenVisible ? <EyeOff /> : <Eye />}
                      </IconButton>
                      <IconButton
                        aria-label="复制签名密钥"
                        variant="outline"
                        onClick={async () => {
                          if (!(await copyToClipboardOrNotify(webhookSigningKey))) return;
                          setTokenCopied(true);
                        }}
                      >
                        {isTokenCopied ? <ClipboardCheckIcon /> : <Copy />}
                      </IconButton>
                    </ButtonGroup>
                    <FieldError errors={[error]} />
                  </Field>
                )}
              />

              <Accordion type="single" collapsible variant="ghost">
                <AccordionItem value="advanced">
                  <AccordionTrigger>高级选项</AccordionTrigger>
                  <AccordionContent>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <Controller
                        control={control}
                        name="stackName"
                        render={({ field, fieldState: { error } }) => (
                          <Field>
                            <FieldLabel>CloudFormation 堆栈名称</FieldLabel>
                            <Input
                              {...field}
                              placeholder={DEFAULT_STACK_NAME}
                              isError={Boolean(error)}
                            />
                            <FieldError errors={[error]} />
                          </Field>
                        )}
                      />
                      <Controller
                        control={control}
                        name="awsRegion"
                        render={({ field, fieldState: { error } }) => (
                          <Field>
                            <FieldLabel>AWS 区域</FieldLabel>
                            <Input
                              {...field}
                              placeholder={DEFAULT_AWS_REGION}
                              isError={Boolean(error)}
                            />
                            <FieldError errors={[error]} />
                          </Field>
                        )}
                      />
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </FieldGroup>

            {hasSavedConfig && (
              <div className="mt-4 rounded-md border border-border bg-container p-4">
                <div className="mb-3 flex items-center gap-2 text-sm text-foreground">
                  <Terminal className="size-4 text-muted" />
                  <span className="font-medium tracking-wide uppercase">
                    部署 CloudFormation 堆栈
                  </span>
                </div>
                <p className="mb-3 text-sm text-muted">
                  运行此命令以创建 CloudFormation 堆栈，用于预配诱饵 IAM 用户并将 CloudTrail 告警回传至 Infisical。
                </p>
                <div className="relative">
                  <pre className="rounded-md border border-border bg-card p-4 pr-12 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap text-foreground">
                    <span className="text-muted select-none">$ </span>
                    {cfCommand}
                  </pre>
                  <IconButton
                    aria-label="复制 CloudFormation 命令"
                    variant="outline"
                    size="xs"
                    className="absolute top-2 right-2"
                    onClick={async () => {
                      if (!(await copyToClipboardOrNotify(cfCommand))) return;
                      setCommandCopied(true);
                    }}
                  >
                    {isCommandCopied ? <ClipboardCheckIcon /> : <Copy />}
                  </IconButton>
                </div>
              </div>
            )}
          </div>

          <SheetFooter className="justify-end border-t">
            <Button variant="ghost" onClick={() => onOpenChange(false)} type="button">
              取消
            </Button>
            <OrgPermissionCan
              I={OrgPermissionHoneyTokenActions.Setup}
              a={OrgPermissionSubjects.HoneyTokens}
            >
              {(isAllowed) => (
                <Button
                  type="submit"
                  variant="project"
                  isPending={isSaving || isTestingConnection}
                  isDisabled={!isAllowed || isSaving || isTestingConnection}
                >
                  {hasSavedConfig ? "保存" : "下一步"}
                </Button>
              )}
            </OrgPermissionCan>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
};
