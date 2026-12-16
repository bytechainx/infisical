import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { InfoIcon, PlusIcon, TrashIcon, TriangleAlertIcon } from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  FieldError,
  IconButton,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";

import { CredentialSourceFields, TCredentialSource } from "./CredentialSourceFields";
import { TProxiedServiceForm } from "./schema";
import { SurfaceSelect } from "./SurfaceSelect";
import { genPlaceholder } from "./utils";

type Props = {
  projectId: string;
  environment: string;
  secretPath: string;
  showCredentialError?: boolean;
  onClearCredentialError?: () => void;
};

export const ProxiedServiceSubstitutionFields = ({
  projectId,
  environment,
  secretPath,
  showCredentialError,
  onClearCredentialError
}: Props) => {
  const {
    control,
    register,
    watch,
    setValue,
    formState: { errors }
  } = useFormContext<TProxiedServiceForm>();

  const substitutionFields = useFieldArray({ control, name: "substitutions" });
  const watchedSubstitutions = watch("substitutions");

  const setSubstitutionSource = (i: number, v: TCredentialSource) => {
    setValue(`substitutions.${i}.secretKey`, v.secretKey ?? "");
    setValue(`substitutions.${i}.dynamicSecretName`, v.dynamicSecretName ?? "");
    setValue(`substitutions.${i}.dynamicSecretField`, v.dynamicSecretField ?? "");
  };

  return (
    <div className="flex flex-col gap-3">
      {showCredentialError && (
        <Alert variant="danger">
          <TriangleAlertIcon />
          <AlertTitle>至少添加一个凭据</AlertTitle>
          <AlertDescription>
            代理服务至少需要一个请求头重写或替换规则。请在下方添加替换规则，或返回“请求头重写”。
          </AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-3">
        {substitutionFields.fields.length === 0 && (
          <div className="rounded-md border border-border bg-container/50 p-4 text-center text-sm text-muted">
            未添加替换项。点击下方添加。
          </div>
        )}
        {substitutionFields.fields.map((row, i) => (
          <div
            key={row.id}
            className="flex flex-col gap-3 rounded-md border border-border bg-container/50 p-4 text-sm"
          >
            <div className="flex flex-wrap items-center gap-x-2 gap-y-2">
              <span className="shrink-0 text-muted">设置</span>
              <Input
                className="w-44 font-mono"
                placeholder="ENV_VAR_NAME"
                isError={Boolean(errors.substitutions?.[i]?.placeholderKey)}
                {...register(`substitutions.${i}.placeholderKey`)}
              />
              <Tooltip>
                <TooltipTrigger asChild>
                  <InfoIcon className="size-3.5 shrink-0 text-muted" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  Infisical 会为您在 Agent 上设置此环境变量，用于保存占位符值。
                </TooltipContent>
              </Tooltip>
              <span className="shrink-0 text-muted">到占位符</span>
              <Input
                className="min-w-0 flex-1 font-mono"
                placeholder="placeholder_value"
                isError={Boolean(errors.substitutions?.[i]?.placeholderValue)}
                {...register(`substitutions.${i}.placeholderValue`)}
              />
              <Tooltip>
                <TooltipTrigger asChild>
                  <InfoIcon className="size-3.5 shrink-0 text-muted" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  Agent 发送的用于替代真实密钥的值，代理会在传输过程中将其替换。已预填为类似真实凭据的格式以便通过客户端格式校验——如果您的客户端需要不同格式，请进行编辑。
                </TooltipContent>
              </Tooltip>
              <IconButton
                variant="ghost"
                size="xs"
                type="button"
                aria-label="移除替换规则"
                className="shrink-0 transition-transform hover:text-danger"
                onClick={() => substitutionFields.remove(i)}
              >
                <TrashIcon className="size-4" />
              </IconButton>
            </div>
            <FieldError
              errors={[
                errors.substitutions?.[i]?.placeholderKey,
                errors.substitutions?.[i]?.placeholderValue
              ]}
            />

            <div className="flex items-center gap-2">
              <span className="shrink-0 text-muted">并将其替换到</span>
              <div className="flex-1">
                <Controller
                  control={control}
                  name={`substitutions.${i}.surfaces`}
                  render={({ field }) => (
                    <SurfaceSelect
                      value={field.value}
                      onChange={field.onChange}
                      isError={Boolean(errors.substitutions?.[i]?.surfaces)}
                    />
                  )}
                />
                <FieldError errors={[errors.substitutions?.[i]?.surfaces]} />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="shrink-0 text-muted">，值为</span>
              <div className="flex-1">
                <CredentialSourceFields
                  projectId={projectId}
                  environment={environment}
                  secretPath={secretPath}
                  value={{
                    secretKey: watchedSubstitutions?.[i]?.secretKey,
                    dynamicSecretName: watchedSubstitutions?.[i]?.dynamicSecretName,
                    dynamicSecretField: watchedSubstitutions?.[i]?.dynamicSecretField
                  }}
                  suggestedSecretKey={watchedSubstitutions?.[i]?.placeholderKey}
                  onChange={(v) => setSubstitutionSource(i, v)}
                  isSecretError={Boolean(errors.substitutions?.[i]?.secretKey)}
                  isFieldError={Boolean(errors.substitutions?.[i]?.dynamicSecretField)}
                />
                <FieldError
                  errors={[
                    errors.substitutions?.[i]?.secretKey,
                    errors.substitutions?.[i]?.dynamicSecretField
                  ]}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
      <div>
        <Button
          variant="ghost"
          size="xs"
          type="button"
          onClick={() => {
            substitutionFields.append({
              secretKey: "",
              dynamicSecretName: "",
              dynamicSecretField: "",
              placeholderKey: "",
              placeholderValue: genPlaceholder(),
              surfaces: []
            });
            onClearCredentialError?.();
          }}
        >
          <PlusIcon className="mr-1 size-4" />
          添加替换项
        </Button>
      </div>
    </div>
  );
};
