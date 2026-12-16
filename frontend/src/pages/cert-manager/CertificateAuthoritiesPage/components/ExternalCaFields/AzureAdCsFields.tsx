import { Control } from "react-hook-form";

import { TAvailableAppConnection } from "@app/hooks/api/appConnections";

import { AppConnectionSelectField } from "./AppConnectionSelectField";
import { FormData } from "./schema";

type Props = {
  control: Control<FormData>;
  availableConnections: TAvailableAppConnection[];
  isPending: boolean;
};

export const AzureAdCsFields = ({ control, availableConnections, isPending }: Props) => (
  <AppConnectionSelectField
    control={control}
    name="configuration.azureAdcsConnection"
    label="Azure ADCS 连接"
    options={availableConnections}
    isLoading={isPending}
    tooltip="Azure ADCS 应用连接包含用于证书请求的 Windows 域凭据和 ADCS 服务器 URL。"
  />
);
