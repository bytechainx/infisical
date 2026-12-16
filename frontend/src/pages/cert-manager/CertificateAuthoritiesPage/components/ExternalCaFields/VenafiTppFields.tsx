import { Control, Controller } from "react-hook-form";
import { Info } from "lucide-react";

import {
  Field,
  FieldError,
  FieldLabel,
  Input,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { TAvailableAppConnection } from "@app/hooks/api/appConnections";

import { AppConnectionSelectField } from "./AppConnectionSelectField";
import { FormData } from "./schema";

type Props = {
  control: Control<FormData>;
  availableConnections: TAvailableAppConnection[];
  isPending: boolean;
};

export const VenafiTppFields = ({ control, availableConnections, isPending }: Props) => (
  <>
    <AppConnectionSelectField
      control={control}
      name="configuration.venafiTppConnection"
      label="Venafi TPP 连接"
      options={availableConnections}
      isLoading={isPending}
      tooltip="Venafi TPP 应用连接包含用于连接到您的 Venafi Trust Protection Platform 实例的凭据。"
    />
    <Controller
      control={control}
      defaultValue=""
      name="configuration.policyDN"
      render={({ field, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel>
            策略 DN <span className="text-danger">*</span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info />
              </TooltipTrigger>
              <TooltipContent className="max-w-sm">
                Venafi TPP 中将用于管理证书的策略文件夹路径（例如 \VED\Policy\Certificates）。
              </TooltipContent>
            </Tooltip>
          </FieldLabel>
          <Input {...field} placeholder="\VED\Policy\Certificates" isError={Boolean(error)} />
          <FieldError errors={[error]} />
        </Field>
      )}
    />
  </>
);
