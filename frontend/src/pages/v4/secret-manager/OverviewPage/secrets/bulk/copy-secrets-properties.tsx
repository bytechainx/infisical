import { Button } from "@infisical/cipher/ui/button";
import { Checkbox } from "@infisical/cipher/ui/checkbox";
import { Icon } from "@infisical/cipher/ui/icon";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger
} from "@infisical/cipher/ui/popover";
import { SlidersHorizontalIcon } from "lucide-react";

import type { CopySecretsAttributes } from "@app/pages/secret-manager/OverviewPage/components/CopySecretsSheet/copySecrets.types";

import styles from "./copy-secrets.module.css";

const properties: {
  key: keyof CopySecretsAttributes;
  label: string;
  description?: string;
}[] = [
  { key: "value", label: "密钥值", description: "仅复制您有权读取的值。" },
  { key: "comment", label: "评论" },
  { key: "tags", label: "标签" },
  { key: "metadata", label: "元数据" },
  { key: "skipMultilineEncoding", label: "多行编码" }
];

export function CopySecretsProperties({
  attributes,
  onChange,
  disabledReason
}: {
  attributes: CopySecretsAttributes;
  onChange: (attributes: CopySecretsAttributes) => void;
  disabledReason?: string;
}) {
  const includedPropertyCount = Object.values(attributes).filter(Boolean).length;

  return (
    <Popover modal>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" disabledReason={disabledReason}>
          <Icon icon={SlidersHorizontalIcon} />
          属性 ({includedPropertyCount}/{properties.length})
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        className={styles.properties}
        aria-labelledby="copy-properties-heading"
      >
        <PopoverHeader>
          <PopoverTitle id="copy-properties-heading">包含属性</PopoverTitle>
          <PopoverDescription>
            密钥名始终会被复制。未选择的属性将保留目标值，新密钥则使用默认值。
          </PopoverDescription>
        </PopoverHeader>
        {properties.map(({ key, label, description }) => (
          <Checkbox
            key={key}
            id={`copy-property-${key}`}
            label={label}
            description={description}
            checked={attributes[key]}
            disabled={Boolean(disabledReason)}
            onCheckedChange={(checked) => onChange({ ...attributes, [key]: checked === true })}
          />
        ))}
      </PopoverContent>
    </Popover>
  );
}
