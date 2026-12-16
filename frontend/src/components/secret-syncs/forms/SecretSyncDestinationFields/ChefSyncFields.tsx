import { Controller, useFormContext, useWatch } from "react-hook-form";

import { SecretSyncConnectionField } from "@app/components/secret-syncs/forms/SecretSyncConnectionField";
import {
  Combobox,
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Label,
  Toggle
} from "@app/components/v3";
import {
  useChefConnectionListDataBagItems,
  useChefConnectionListDataBags
} from "@app/hooks/api/appConnections/chef";
import { SecretSync } from "@app/hooks/api/secretSyncs";

import { TSecretSyncForm } from "../schemas";

export const ChefSyncFields = () => {
  const { control, setValue } = useFormContext<
    TSecretSyncForm & { destination: SecretSync.Chef }
  >();

  const connectionId = useWatch({ name: "connection.id", control });
  const dataBagName = useWatch({ name: "destinationConfig.dataBagName", control });

  const { data: dataBags, isLoading: isDataBagsLoading } = useChefConnectionListDataBags(
    connectionId,
    {
      enabled: Boolean(connectionId)
    }
  );

  const { data: dataBagItems, isLoading: isDataBagItemsLoading } =
    useChefConnectionListDataBagItems(connectionId, dataBagName, {
      enabled: Boolean(connectionId && dataBagName)
    });

  const handleChangeConnection = () => {
    setValue("destinationConfig.dataBagName", "");
    setValue("destinationConfig.dataBagItemName", "");
  };

  return (
    <FieldGroup>
      <SecretSyncConnectionField onChange={handleChangeConnection} />

      <Controller
        name="destinationConfig.dataBagName"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-chef-data-bag-name-label"
              htmlFor="secret-sync-chef-data-bag-name"
            >
              Data Bag
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-labelledby="secret-sync-chef-data-bag-name-label"
                aria-describedby={error ? "secret-sync-chef-data-bag-name-error" : undefined}
                id="secret-sync-chef-data-bag-name"
                isError={Boolean(error)}
                isLoading={isDataBagsLoading && Boolean(connectionId)}
                isDisabled={!connectionId}
                value={dataBags?.find((dataBag) => dataBag.name === value) ?? null}
                onValueChange={(option) => {
                  const selectedDataBag = option;
                  onChange(selectedDataBag?.name ?? "");
                  setValue("destinationConfig.dataBagItemName", "");
                }}
                options={dataBags}
                placeholder="选择数据包..."
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.name}
                modal
              />
              <FieldError id="secret-sync-chef-data-bag-name-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />

      <Controller
        name="destinationConfig.dataBagItemName"
        control={control}
        render={({ field: { value, onChange }, fieldState: { error } }) => (
          <Field>
            <FieldLabel
              id="secret-sync-chef-data-bag-item-name-label"
              htmlFor="secret-sync-chef-data-bag-item-name"
            >
              Data Bag Item
            </FieldLabel>
            <FieldContent>
              <Combobox
                aria-labelledby="secret-sync-chef-data-bag-item-name-label"
                aria-describedby={error ? "secret-sync-chef-data-bag-item-name-error" : undefined}
                id="secret-sync-chef-data-bag-item-name"
                isError={Boolean(error)}
                isLoading={isDataBagItemsLoading && Boolean(connectionId && dataBagName)}
                isDisabled={!connectionId || !dataBagName}
                value={dataBagItems?.find((dataBagItem) => dataBagItem.name === value) ?? null}
                onValueChange={(option) => {
                  const selectedDataBagItem = option;
                  onChange(selectedDataBagItem?.name ?? "");
                }}
                options={dataBagItems}
                placeholder="选择数据包项..."
                getOptionLabel={(option) => option.name}
                getOptionValue={(option) => option.name}
                modal
              />
              <FieldError id="secret-sync-chef-data-bag-item-name-error" errors={[error]} />
            </FieldContent>
          </Field>
        )}
      />

      <Controller
        name="destinationConfig.shouldEncryptSecrets"
        control={control}
        render={({ field: { value, onChange } }) => (
          <Field orientation="horizontal">
            <FieldContent>
              <Label htmlFor="secret-sync-chef-encrypt-secrets">加密密钥</Label>
              <FieldDescription>
                将该条目写入为 Chef 加密数据包条目。请先将您的数据包密钥添加到所选 Chef 连接中，并将同一密钥复制到读取该条目的每个节点。
              </FieldDescription>
            </FieldContent>
            <Toggle
              id="secret-sync-chef-encrypt-secrets"
              variant="project"
              checked={Boolean(value)}
              onCheckedChange={onChange}
            />
          </Field>
        )}
      />
    </FieldGroup>
  );
};
