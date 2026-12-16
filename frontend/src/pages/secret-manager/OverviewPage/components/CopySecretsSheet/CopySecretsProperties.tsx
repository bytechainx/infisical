import { SlidersHorizontalIcon } from "lucide-react";

import {
  Button,
  Checkbox,
  Field,
  FieldContent,
  FieldDescription,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger
} from "@app/components/v3";

import type { CopySecretsAttributes } from "./copySecrets.types";

const properties = [
  { key: "value", label: "密钥值", description: "复制您拥有读取权限的值。" },
  { key: "comment", label: "评论", description: "包含附加到每个密钥的备注。" },
  { key: "tags", label: "标签", description: "包含已分配的标签。" },
  { key: "metadata", label: "元数据", description: "包含自定义键/值元数据。" },
  {
    key: "skipMultilineEncoding",
    label: "多行编码",
    description: "保留多行编码设置。"
  }
] as const;

export const CopySecretsProperties = ({
  attributes,
  onChange,
  isDisabled
}: {
  attributes: CopySecretsAttributes;
  onChange: (attributes: CopySecretsAttributes) => void;
  isDisabled: boolean;
}) => {
  const includedPropertyCount = Object.values(attributes).filter(Boolean).length;

  return (
    <Popover modal>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" isDisabled={isDisabled}>
          <SlidersHorizontalIcon /> 属性 ({includedPropertyCount}/{properties.length})
        </Button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        className="flex max-w-[calc(100vw-2rem)] flex-col gap-4"
        aria-labelledby="copy-properties-heading"
      >
        <div className="flex flex-col gap-1">
          <h3 id="copy-properties-heading" className="text-sm font-normal">
            包含属性
          </h3>
          <p className="text-xs text-muted">
            密钥名始终会被复制。未选择的属性将保留目标中的现有值，或为新密钥使用默认值。
          </p>
        </div>
        {properties.map(({ key, label, description }) => (
          <Field key={key} orientation="horizontal">
            <Checkbox
              id={`copy-property-${key}`}
              variant="project"
              isChecked={attributes[key]}
              isDisabled={isDisabled}
              aria-describedby={`copy-property-${key}-description`}
              onCheckedChange={(checked) => onChange({ ...attributes, [key]: checked === true })}
            />
            <FieldContent>
              <Label htmlFor={`copy-property-${key}`}>{label}</Label>
              <FieldDescription id={`copy-property-${key}-description`}>
                {description}
              </FieldDescription>
            </FieldContent>
          </Field>
        ))}
      </PopoverContent>
    </Popover>
  );
};
