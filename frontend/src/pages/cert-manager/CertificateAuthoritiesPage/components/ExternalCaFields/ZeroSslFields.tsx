import { Control } from "react-hook-form";

import { TAvailableAppConnection } from "@app/hooks/api/appConnections";

import { AppConnectionSelectField } from "./AppConnectionSelectField";
import { FormData } from "./schema";

type Props = {
  control: Control<FormData>;
  availableConnections: TAvailableAppConnection[];
  isPending: boolean;
};

export const ZeroSslFields = ({ control, availableConnections, isPending }: Props) => (
  <AppConnectionSelectField
    control={control}
    name="configuration.zerosslConnection"
    label="ZeroSSL 连接"
    options={availableConnections}
    isLoading={isPending}
    required
    tooltip="ZeroSSL 应用连接提供用于提交证书订单的 API 访问密钥。"
  />
);
