import { useFormContext } from "react-hook-form";

import {
  Badge,
  Detail,
  DetailGroup,
  DetailGroupHeader,
  DetailLabel,
  DetailValue
} from "@app/components/v3";

import { HeaderRewritingMode, TCredentialSourceForm, TProxiedServiceForm } from "./schema";

const NONE = <span className="text-muted italic">无</span>;

const hasSource = (src?: TCredentialSourceForm) =>
  Boolean(src?.secretKey || src?.dynamicSecretName);

const SourceValue = ({ src }: { src?: TCredentialSourceForm }) => {
  if (src?.dynamicSecretName) {
    return (
      <DetailValue className="font-mono">
        {src.dynamicSecretName}
        {src.dynamicSecretField ? ` → ${src.dynamicSecretField}` : ""}
      </DetailValue>
    );
  }
  return <DetailValue className="font-mono">{src?.secretKey || NONE}</DetailValue>;
};

export const ProxiedServiceReviewFields = () => {
  const { watch } = useFormContext<TProxiedServiceForm>();
  const { name, hostPattern, isEnabled, headerMode, headers, basicAuth, substitutions } = watch();

  const isBasicAuth = headerMode === HeaderRewritingMode.BasicAuth;
  const activeHeaders = headers.filter((h) => h.headerName && hasSource(h));

  return (
    <div className="mb-4 flex flex-col gap-y-8">
      <DetailGroup>
        <DetailGroupHeader className="border-b border-border pb-2">详情</DetailGroupHeader>
        <div className="flex flex-wrap gap-x-8 gap-y-4">
          <Detail>
            <DetailLabel>名称</DetailLabel>
            <DetailValue>{name}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>主机模式</DetailLabel>
            <DetailValue className="font-mono">{hostPattern}</DetailValue>
          </Detail>
          <Detail>
            <DetailLabel>状态</DetailLabel>
            <DetailValue>
              <Badge variant={isEnabled ? "success" : "neutral"}>
                {isEnabled ? "已启用" : "已禁用"}
              </Badge>
            </DetailValue>
          </Detail>
        </div>
      </DetailGroup>

      <DetailGroup>
        <DetailGroupHeader className="border-b border-border pb-2">
          请求头重写
        </DetailGroupHeader>
        {isBasicAuth ? (
          <div className="flex flex-wrap gap-x-8 gap-y-4">
            <Detail>
              <DetailLabel>类型</DetailLabel>
              <DetailValue>Basic 认证</DetailValue>
            </Detail>
            <Detail>
              <DetailLabel>用户名</DetailLabel>
              <SourceValue src={basicAuth?.username} />
            </Detail>
            <Detail>
              <DetailLabel>密码</DetailLabel>
              {hasSource(basicAuth?.password) ? (
                <SourceValue src={basicAuth?.password} />
              ) : (
                <DetailValue>{NONE}</DetailValue>
              )}
            </Detail>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {activeHeaders.length === 0
              ? NONE
              : activeHeaders.map((h) => (
                  <div
                    key={`${h.headerName}-${h.secretKey}-${h.dynamicSecretName}`}
                    className="flex flex-wrap gap-x-8 gap-y-4"
                  >
                    <Detail>
                      <DetailLabel>请求头</DetailLabel>
                      <DetailValue className="font-mono">
                        {h.headerName}
                        {h.headerPrefix ? `: ${h.headerPrefix} …` : ""}
                      </DetailValue>
                    </Detail>
                    <Detail>
                      <DetailLabel>值</DetailLabel>
                      <SourceValue src={h} />
                    </Detail>
                  </div>
                ))}
          </div>
        )}
      </DetailGroup>

      <DetailGroup>
        <DetailGroupHeader className="border-b border-border pb-2">替换</DetailGroupHeader>
        <div className="flex flex-col gap-3">
          {substitutions.length === 0
            ? NONE
            : substitutions.map((s) => (
                <div
                  key={`${s.placeholderKey}-${s.secretKey}-${s.dynamicSecretName}`}
                  className="flex flex-wrap gap-x-8 gap-y-4"
                >
                  <Detail>
                    <DetailLabel>环境变量</DetailLabel>
                    <DetailValue className="font-mono">{s.placeholderKey}</DetailValue>
                  </Detail>
                  <Detail>
                    <DetailLabel>替换位置</DetailLabel>
                    <DetailValue className="capitalize">
                      {s.surfaces.join(", ") || NONE}
                    </DetailValue>
                  </Detail>
                  <Detail>
                    <DetailLabel>值</DetailLabel>
                    <SourceValue src={s} />
                  </Detail>
                </div>
              ))}
        </div>
      </DetailGroup>
    </div>
  );
};
