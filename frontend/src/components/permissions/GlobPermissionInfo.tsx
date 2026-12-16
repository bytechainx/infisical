import { useId, useState } from "react";
import picomatch from "picomatch";

import { Field, FieldDescription, FieldLabel, Input } from "../v3";

export const GlobPatternTooltip = () => (
  <div className="space-y-1.5 text-left text-xs">
    <p className="font-medium text-foreground-secondary">此字段支持 glob 模式：</p>
    <div className="text-label">
      <code className="text-warning/80">*</code> 匹配单个路径段
      <br />
      <span className="text-muted">user/* 匹配 user/admin，但不匹配 user/admin/service</span>
    </div>
    <div className="text-label">
      <code className="text-warning/80">**</code> 在任意深度匹配零个或多个分段
      <br />
      <span className="text-muted">user/** 匹配 user/admin、user/admin/service 等</span>
    </div>
  </div>
);

export const BashGlobPatternTooltip = () => (
  <div className="space-y-1.5 text-left text-xs">
    <p className="font-medium text-foreground-secondary">此字段支持 glob 模式：</p>
    <p className="text-label">
      <code className="text-warning/80">*</code> 匹配任意字符
    </p>
    <p>
      <span className="text-muted">user/* 匹配 user/admin、user/admin/service 等</span>
    </p>
  </div>
);

export const GlobPermissionInfo = () => {
  const id = useId();
  const [pattern, setPattern] = useState("");
  const [text, setText] = useState("");

  const hasInput = Boolean(pattern && text);
  // Must stay in sync with the backend's $glob evaluation (backend/src/lib/casl/index.ts)
  const isMatch = hasInput && picomatch.isMatch(text, pattern, { strictSlashes: false });

  return (
    <div className="space-y-4 text-xs">
      <div className="space-y-2">
        <p>Glob 模式使用特殊通配符来匹配资源或路径：</p>
        <ul className="list-disc space-y-0.5 pl-4 text-accent">
          <li>
            <code>*</code> — 匹配除以下字符外的任意字符： <code>/</code> (e.g., <code>dev-*</code>{" "}
            匹配 <code>dev-api</code>)
          </li>
          <li>
            <code>**</code> — 跨多级匹配，包括 <code>/</code> (e.g.,{" "}
            <code>/services/**</code>)
          </li>
          <li>
            <code>?</code> — 精确匹配单个字符（例如 <code>db-?</code>)
          </li>
          <li>
            <code>{"{a,b}"}</code> — 匹配任一备选项
          </li>
        </ul>
        <p className="text-accent">
          末尾的 <code>{"/*"}</code> 仅匹配文件夹的直接子项，而不匹配文件夹本身： <code>/app/*</code> 不直接匹配以下路径中的密钥： <code>/app</code>。请使用 <code>/app/**</code> 以匹配文件夹及其下的所有内容。
        </p>
      </div>
      <Field>
        <FieldLabel htmlFor={`${id}-pattern`}>Glob 模式</FieldLabel>
        <Input
          id={`${id}-pattern`}
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
          placeholder="/app/**"
        />
        <FieldDescription>
          示例：dev-*、/services/**、config-?、 {"{dev,staging}"}-*
        </FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${id}-test`}>测试字符串</FieldLabel>
        <Input
          id={`${id}-test`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="/app/config"
        />
        {hasInput ? (
          <p className={isMatch ? "text-success" : "text-danger"}>
            {isMatch ? "匹配模式" : "不匹配该模式"}
          </p>
        ) : (
          <FieldDescription>输入用于测试该模式的值</FieldDescription>
        )}
      </Field>
    </div>
  );
};
