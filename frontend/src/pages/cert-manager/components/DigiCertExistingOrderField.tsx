import { useEffect } from "react";
import { Controller, UseFormReturn } from "react-hook-form";
import { InfoIcon } from "lucide-react";

import {
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";
import { useDigiCertConnectionListOrders } from "@app/hooks/api/appConnections/digicert";

export enum ExternalOrderMode {
  UseExisting = "use-existing",
  Reissue = "reissue"
}

export const isUsingExistingCertificate = (data: {
  externalOrderId?: string | null;
  externalOrderMode?: ExternalOrderMode;
}) => Boolean(data.externalOrderId) && data.externalOrderMode === ExternalOrderMode.UseExisting;

type DigiCertExistingOrderFieldProps = {
  form: UseFormReturn<any>;
  digicert: { appConnectionId: string; organizationId: number; productNameId: string };
};

export const DigiCertExistingOrderField = ({ form, digicert }: DigiCertExistingOrderFieldProps) => {
  const { data: codeSigningOrders = [], isLoading: isOrdersLoading } =
    useDigiCertConnectionListOrders(
      digicert.appConnectionId,
      digicert.organizationId,
      digicert.productNameId
    );

  const orderOptions = codeSigningOrders.map((o) => ({
    value: String(o.orderId),
    label: `${o.commonName || o.organizationName || "Code signing certificate"} (#${o.orderId})`,
    commonName: o.commonName
  }));
  type OrderOption = (typeof orderOptions)[number];

  const externalOrderId = form.watch("externalOrderId") as string | null;

  useEffect(() => {
    if (
      !isOrdersLoading &&
      externalOrderId &&
      !orderOptions.some((option) => option.value === externalOrderId)
    ) {
      form.setValue("externalOrderId", null);
    }
  }, [isOrdersLoading, externalOrderId, orderOptions, form]);

  return (
    <Controller
      name="externalOrderId"
      control={form.control}
      render={({ field }) => (
        <Field>
          <FieldLabel>
            <span className="inline-flex items-center gap-1.5">
              现有订单（可选）
              <Tooltip>
                <TooltipTrigger asChild>
                  <InfoIcon className="h-3.5 w-3.5 text-muted" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  使用您已有的订单，而非创建新订单。名称和有效期将沿用该订单。
                </TooltipContent>
              </Tooltip>
            </span>
          </FieldLabel>
          <FieldContent>
            <Combobox<OrderOption>
              isLoading={isOrdersLoading}
              options={orderOptions}
              value={orderOptions.find((o) => o.value === field.value) ?? null}
              onValueChange={(opt) => {
                field.onChange(opt?.value ?? null);
                form.setValue(
                  "commonName",
                  opt ? opt.commonName || "Code signing certificate" : ""
                );
              }}
              getOptionLabel={(opt) => opt.label}
              getOptionValue={(opt) => opt.value}
              placeholder="签发新证书"
              searchPlaceholder="搜索订单..."
              searchAriaLabel="Search orders"
              clearAriaLabel="Clear existing order"
              emptyMessage="未找到现有订单。"
            />
            <FieldDescription>留空以签发新证书。</FieldDescription>
          </FieldContent>
        </Field>
      )}
    />
  );
};
