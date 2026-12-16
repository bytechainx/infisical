import { Controller, useFormContext, useWatch } from "react-hook-form";
import { Info } from "lucide-react";

import {
  Combobox,
  Field,
  FieldError,
  FieldLabel,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { PkiSync, TKempVirtualService, useListKempVirtualServices } from "@app/hooks/api/pkiSyncs";

import { PkiSyncConnectionField } from "./PkiSyncConnectionField";
import { TPkiSyncForm } from "./schemas/pki-sync-schema";

const getVirtualServiceLabel = (vs: TKempVirtualService) =>
  vs.name ? `${vs.name} (${vs.address}:${vs.port})` : `${vs.address}:${vs.port}`;

export const KempLoadMasterPkiSyncFields = () => {
  const { control, setValue } = useFormContext<
    TPkiSyncForm & { destination: PkiSync.KempLoadMaster }
  >();

  const connectionId = useWatch({ control, name: "connection.id" });

  const { data: virtualServices = [], isLoading: isLoadingVirtualServices } =
    useListKempVirtualServices({ connectionId }, { enabled: Boolean(connectionId) });

  return (
    <>
      <PkiSyncConnectionField
        onChange={() => {
          setValue("destinationConfig.virtualServiceId", undefined);
        }}
      />
      <Controller
        name="destinationConfig.virtualServiceId"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field className="mb-4">
            <FieldLabel htmlFor="pki-sync-kemp-virtual-service">
              虚拟服务 <span className="text-muted">（可选）</span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Info />
                </TooltipTrigger>
                <TooltipContent className="max-w-sm">
                  要将证书绑定到的虚拟服务（Virtual Service）。留空则仅导入证书而不绑定到虚拟服务。
                </TooltipContent>
              </Tooltip>
            </FieldLabel>
            <Combobox
              id="pki-sync-kemp-virtual-service"
              isDisabled={!connectionId}
              isLoading={Boolean(connectionId) && isLoadingVirtualServices}
              options={virtualServices}
              value={virtualServices.find((vs) => vs.id === value) ?? null}
              onValueChange={(option) => onChange(option?.id)}
              getOptionLabel={(option) => getVirtualServiceLabel(option)}
              getOptionValue={(option) => option.id}
              getOptionKeywords={(option) => [option.id]}
              placeholder={
                connectionId
                  ? "不设置以仅导入证书"
                  : "请先选择一个连接"
              }
              isError={Boolean(error)}
            />
            <FieldError errors={[error]} />
          </Field>
        )}
      />
    </>
  );
};
