import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Field } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, InlineGrow, Stack } from "@infisical/cipher/ui/layout";

import { CertificateRevocationListsUpgradeIntent } from "@app/components/license/UpgradeGate/upgrade-intents";
import {
  DEFAULT_CRL_VALIDITY_DAYS,
  MAX_CRL_VALIDITY_DAYS,
  MAX_INTERNAL_CA_DISTRIBUTION_POINT_URLS,
  MIN_CRL_VALIDITY_DAYS
} from "@app/hooks/api/ca/types";

import { useUpgradeGate } from "../../license/useUpgradeGate";
import type { CrlUrl, FieldErrors } from "./crl";

const addUrlBlock = (locked: boolean, count: number) => {
  if (locked) return "Custom CRL URLs are on the Enterprise plan";
  if (count >= MAX_INTERNAL_CA_DISTRIBUTION_POINT_URLS)
    return `Up to ${MAX_INTERNAL_CA_DISTRIBUTION_POINT_URLS} URLs`;
  return undefined;
};

const CrlUrlRow = ({
  url,
  index,
  error,
  onChange,
  onRemove
}: {
  url: CrlUrl;
  index: number;
  error?: string;
  onChange: (value: string) => void;
  onRemove: () => void;
}) => (
  <Field error={error}>
    <Inline gap={8} align="center" wrap={false}>
      <InlineGrow>
        <Input
          aria-label={`CRL URL ${index + 1}`}
          value={url.value}
          mono
          placeholder="https://crl.example.com/internal-ca.crl"
          invalid={Boolean(error)}
          onChange={(event) => onChange(event.target.value)}
        />
      </InlineGrow>
      <Button variant="outline" size="icon" icon="trash" iconOnly onClick={onRemove}>
        移除 URL
      </Button>
    </Inline>
  </Field>
);

export const CrlUrlsField = ({
  urls,
  errors,
  locked,
  onChange
}: {
  urls: CrlUrl[];
  errors: FieldErrors;
  locked: boolean;
  onChange: (urls: CrlUrl[]) => void;
}) => (
  <Field
    group
    label="CRL 分发点"
    optional
    description={
      locked
        ? "自定义 CRL 分发点仅限企业版方案使用。"
        : `嵌入在已签发证书中的备用 CRL URL。最多 ${MAX_INTERNAL_CA_DISTRIBUTION_POINT_URLS} 个 URL。`
    }
    wide
  >
    <Stack gap={8}>
      {urls.map((url, index) => (
        <CrlUrlRow
          key={url.id}
          url={url}
          index={index}
          error={errors[url.id]}
          onChange={(value) =>
            onChange(urls.map((entry) => (entry.id === url.id ? { ...entry, value } : entry)))
          }
          onRemove={() => onChange(urls.filter((entry) => entry.id !== url.id))}
        />
      ))}
      <div>
        <Button
          variant="outline"
          size="sm"
          icon="plus"
          disabledReason={addUrlBlock(locked, urls.length)}
          onClick={() => onChange([...urls, { id: crypto.randomUUID(), value: "" }])}
        >
          添加 URL
        </Button>
      </div>
    </Stack>
  </Field>
);

const useCrlValidityGate = (locked: boolean) => {
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const gate = () =>
    locked &&
    openUpgradeGate({
      intent: {
        ...CertificateRevocationListsUpgradeIntent,
        upgradeLabel: "Unlock CRL validity",
        title: "设置 CRL 有效期",
        description:
          "Enterprise 套餐包含自定义 CRL 有效期功能。请查看套餐以继续。"
      },
      paywallKey: "cert-manager.ca-crl-validity"
    });
  return { gate, upgradeGate };
};

const isTyping = (event: React.KeyboardEvent) =>
  (event.key.length === 1 || event.key === "Backspace") && !event.metaKey;

export const CrlValidityField = ({
  value,
  error,
  locked,
  disabledReason,
  onChange
}: {
  value: string;
  error?: string;
  locked: boolean;
  disabledReason?: string;
  onChange: (value: string) => void;
}) => {
  const { gate, upgradeGate } = useCrlValidityGate(locked);
  const canReset = locked && !disabledReason && Number(value) !== DEFAULT_CRL_VALIDITY_DAYS;
  return (
    <Field
      label={
        <Inline gap={8} align="center">
          CRL 有效期（天）
          {locked && (
            <Badge size="sm" tone="info">
              企业版
            </Badge>
          )}
        </Inline>
      }
      description={
        disabledReason ??
        `每个 CRL 的有效期，范围为 ${MIN_CRL_VALIDITY_DAYS} 至 ${MAX_CRL_VALIDITY_DAYS} 天。过期前会重新生成。`
      }
      error={error}
    >
      <Inline gap={8} align="center">
        <Input
          type="number"
          width="xs"
          min={MIN_CRL_VALIDITY_DAYS}
          max={MAX_CRL_VALIDITY_DAYS}
          value={value}
          readOnly={locked}
          disabled={Boolean(disabledReason)}
          invalid={Boolean(error)}
          onClick={gate}
          onKeyDown={(event) => isTyping(event) && gate()}
          onChange={(event) => onChange(event.target.value)}
        />
        {canReset && (
          <Button variant="outline" onClick={() => onChange(String(DEFAULT_CRL_VALIDITY_DAYS))}>
            {`重置为 ${DEFAULT_CRL_VALIDITY_DAYS} 天`}
          </Button>
        )}
      </Inline>
      {upgradeGate}
    </Field>
  );
};
