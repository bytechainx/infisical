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

export const AdcsFields = ({ control, availableConnections, isPending }: Props) => (
  <>
    <AppConnectionSelectField
      control={control}
      name="configuration.adcsConnection"
      label="ADCS 连接"
      required
      options={availableConnections}
      isLoading={isPending}
      tooltip="ADCS 应用连接包含用于访问 AD CS 服务器的 Windows 域凭据和网关。"
    />
    <Controller
      control={control}
      defaultValue=""
      name="configuration.caName"
      render={({ field, fieldState: { error } }) => (
        <Field className="mb-4">
          <FieldLabel>
            证书颁发机构 <span className="text-muted">（可选）</span>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info />
              </TooltipTrigger>
              <TooltipContent className="max-w-sm">
                <div className="flex flex-col gap-2">
                  <p>
                    AD CS 证书颁发机构名称（CA 的公用名），例如{" "}
                    <span className="font-mono">corp-ca01-CA</span>.
                  </p>
                  <p>
                    仅当网关可以通过 SMB (TCP 445) 访问 CA 主机以自动发现名称时留空，否则请在此输入。
                  </p>
                  <p>
                    要查找该名称，请在 AD CS 服务器上运行以下命令：
                    <br />
                    <span className="font-mono">certutil -getreg CA\CommonName</span>
                  </p>
                </div>
              </TooltipContent>
            </Tooltip>
          </FieldLabel>
          <Input
            {...field}
            placeholder="输入 CA 名称（留空则自动发现）"
            isError={Boolean(error)}
          />
          <FieldError errors={[error]} />
        </Field>
      )}
    />
  </>
);
