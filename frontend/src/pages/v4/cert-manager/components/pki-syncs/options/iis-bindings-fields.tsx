import { Alert } from "@infisical/cipher/ui/alert";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Grid, Stack } from "@infisical/cipher/ui/layout";
import { Switch } from "@infisical/cipher/ui/switch";
import { SmallText } from "@infisical/cipher/ui/text";

import {
  iisBindingKey,
  isSavedRowRemoved,
  REMOVED_IIS_BINDING_NOTICE
} from "@app/components/pki-syncs/forms/pki-sync-saved-rows";
import { PkiSyncFormSchema } from "@app/components/pki-syncs/forms/schemas/pki-sync-schema";
import {
  EMPTY_IIS_BINDING_ROW,
  MAX_IIS_BINDINGS
} from "@app/components/pki-syncs/forms/schemas/windows-certificate-store-pki-sync-destination-schema";
import type { TWindowsIisBinding } from "@app/hooks/api/pkiSyncs/types";

import { schemaErrors, valueAt } from "../draft-values";
import { TextField, usePkiSyncDraft } from "../fields";
import { useDraftList } from "./destination-options";

const BASE = "syncOptions.iisBindings";

export function PkiSyncIisBindingsFields() {
  const { values, saved, errors, setValue } = usePkiSyncDraft();
  const bindings = useDraftList<Partial<TWindowsIisBinding>>(BASE);
  const isSavedBindingRemoved = isSavedRowRemoved(
    valueAt(saved, BASE) as Partial<TWindowsIisBinding>[] | undefined,
    bindings.items,
    iisBindingKey
  );
  const atLimit = bindings.items.length >= MAX_IIS_BINDINGS;
  // Errors show on Continue or Save, but SNI makes Hostname required, so that rule is checked as soon as either
  // field changes.
  const liveErrors = bindings.items.some((binding) => binding.sni)
    ? schemaErrors(PkiSyncFormSchema, values, [BASE])
    : {};

  return (
    <Stack gap={12}>
      {bindings.items.map((binding, index) => {
        const path = `${BASE}.${index}`;
        const hostname = `${path}.hostname`;
        const isSniOn = Boolean(binding.sni);
        const hostnameError = errors[hostname] ?? (isSniOn ? liveErrors[hostname] : undefined);
        return (
          <Card
            key={bindings.keys[index]}
            variant="framed"
            size="sm"
            title={`绑定 ${index + 1}`}
            action={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                icon="trash"
                iconOnly
                aria-label={`移除绑定 ${index + 1}`}
                onClick={() => bindings.remove(index)}
              />
            }
          >
            <Stack gap={16}>
              <Grid columns={2} gap={16}>
                <TextField name={`${path}.siteName`} label="站点" placeholder="Default Web Site" />
                <Field
                  label="主机名"
                  optional={!isSniOn}
                  description="留空以响应此 IP 地址和端口上任何主机名的请求。SNI 需要指定主机名。"
                  error={hostnameError}
                >
                  <Input
                    name={hostname}
                    value={(valueAt(values, hostname) as string | undefined) ?? ""}
                    onChange={(event) => setValue(hostname, event.target.value)}
                    placeholder="www.example.com"
                    invalid={Boolean(hostnameError)}
                    mono
                    autoComplete="off"
                  />
                </Field>
                <TextField name={`${path}.ipAddress`} label="IP 地址" placeholder="*" mono />
                <TextField name={`${path}.port`} label="端口" placeholder="443" numeric />
              </Grid>
              <Switch
                label="SNI"
                checked={isSniOn}
                onCheckedChange={(checked) => setValue(`${path}.sni`, checked)}
              />
            </Stack>
          </Card>
        );
      })}
      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          icon="plus"
          disabledReason={atLimit ? `A sync holds up to ${MAX_IIS_BINDINGS} bindings` : undefined}
          onClick={() => bindings.append({ ...EMPTY_IIS_BINDING_ROW })}
        >
          添加绑定
        </Button>
      </div>
      <SmallText muted>最多 {MAX_IIS_BINDINGS} 绑定。</SmallText>
      {isSavedBindingRemoved && <Alert tone="info">{REMOVED_IIS_BINDING_NOTICE}</Alert>}
    </Stack>
  );
}
