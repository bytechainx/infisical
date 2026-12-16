import { useState } from "react";
import { Button } from "@infisical/cipher/ui/button";
import { Combobox } from "@infisical/cipher/ui/combobox";
import { Field, FieldDescription, FieldLegend, FieldSet } from "@infisical/cipher/ui/field";
import { Input } from "@infisical/cipher/ui/input";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { Select } from "@infisical/cipher/ui/select";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle
} from "@infisical/cipher/ui/sheet";
import { Textarea } from "@infisical/cipher/ui/textarea";

import { CertKeyAlgorithm } from "@app/hooks/api/certificates/enums";
import type { KmipClientCertificate, TKmipClient } from "@app/hooks/api/kmip/types";

import { CopyButton } from "../../access/org/detail-parts";
import { failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { keyAlgorithmOptions } from "./shared";

import css from "./kmip.module.css";

const methods = [
  {
    value: "managed",
    label: "已管理",
    description: "Infisical 会生成并管理私钥。"
  },
  {
    value: "csr",
    label: "证书签名请求 (CSR)",
    description: "签发来自自行生成私钥的设备（例如 Dell iDRAC）的 CSR。"
  }
];

const CSR_PLACEHOLDER =
  "-----BEGIN CERTIFICATE REQUEST-----\nMIIByDCCAU4CAQAwfjELMAkGA1UEBhMCVVMx...\n-----END CERTIFICATE REQUEST-----";

const Literal = ({ value, label }: { value: string; label: string }) => (
  <span className={`${css.value} ${css.mono}`}>
    <span className={css.valueText}>{value}</span>
    <CopyButton value={value} label={label} />
  </span>
);

export const KmipCertificateSheet = ({
  client,
  onClose,
  onIssued
}: {
  client: TKmipClient;
  onClose: () => void;
  onIssued: (certificate: KmipClientCertificate) => void;
}) => {
  const generate = useV4Adapter("kmip").useGenerateClientCertificate();
  const [method, setMethod] = useState("managed");
  const [ttl, setTtl] = useState("");
  const [keyAlgorithm, setKeyAlgorithm] = useState<string>(CertKeyAlgorithm.RSA_2048);
  const [csr, setCsr] = useState("");
  const [errors, setErrors] = useState<{ ttl?: string; csr?: string }>({});
  const [pending, setPending] = useState(false);
  const isCsr = method === "csr";

  const submit = async () => {
    const next = {
      ttl: ttl.trim() ? undefined : "TTL is required",
      csr: isCsr && !csr.trim() ? "CSR is required" : undefined
    };
    setErrors(next);
    if (next.ttl || next.csr) return;
    setPending(true);
    try {
      const certificate = await generate.mutateAsync({
        clientId: client.id,
        ttl,
        ...(isCsr ? { csr } : { keyAlgorithm: keyAlgorithm as CertKeyAlgorithm })
      });
      saved(`Successfully ${isCsr ? "signed" : "generated"} KMIP client certificate`);
      onIssued(certificate);
      onClose();
    } catch (error) {
      failed("Failed to create certificate", error);
    } finally {
      setPending(false);
    }
  };

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent size="md" pending={pending}>
        <SheetHeader>
          <SheetTitle>{`${client.name} 的证书`}</SheetTitle>
          <SheetDescription>
            为此客户端生成私钥或签名证书签名请求。
          </SheetDescription>
        </SheetHeader>
        <SheetBody>
          <form
            id="kmip-client-certificate"
            autoComplete="off"
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <Stack gap={16}>
              <Field
                label="请求方法"
                description={methods.find((entry) => entry.value === method)?.description}
                wide
              >
                <Select
                  label="请求方法"
                  value={method}
                  options={methods.map(({ value, label }) => ({ value, label }))}
                  onChange={setMethod}
                />
              </Field>
              <Field label="TTL" error={errors.ttl} wide>
                <Input
                  autoFocus
                  placeholder="2 days, 1d, 2h, 1y, ..."
                  value={ttl}
                  invalid={Boolean(errors.ttl)}
                  onChange={(event) => setTtl(event.target.value)}
                />
              </Field>
              {isCsr ? (
                <>
                  <Field label="证书签名请求" error={errors.csr} wide>
                    <Textarea
                      mono
                      rows={8}
                      spellCheck={false}
                      placeholder={CSR_PLACEHOLDER}
                      value={csr}
                      aria-invalid={Boolean(errors.csr) || undefined}
                      onChange={(event) => setCsr(event.target.value)}
                    />
                  </Field>
                  <FieldSet>
                    <FieldLegend variant="label">证书主体值</FieldLegend>
                    <FieldDescription>
                      签名证书使用这些固定的 CN 和 OU 值。如果您的设备在生成 CSR 时要求输入主题值，请使用这些值。CSR 中的 O、L、ST 和 C 值将会保留。
                    </FieldDescription>
                    <DataList
                      variant="props"
                      density="compact"
                      items={[
                        [
                          "CN, the client ID",
                          <Literal key="cn" value={client.id} label="复制客户端 ID" />
                        ],
                        [
                          "OU, the project ID",
                          <Literal key="ou" value={client.projectId} label="复制项目 ID" />
                        ]
                      ]}
                    />
                  </FieldSet>
                </>
              ) : (
                <Field label="密钥算法" description="对客户端证书进行签名。" wide>
                  <Combobox
                    label="密钥算法"
                    value={keyAlgorithm}
                    options={keyAlgorithmOptions}
                    onChange={setKeyAlgorithm}
                  />
                </Field>
              )}
            </Stack>
          </form>
        </SheetBody>
        <SheetFooter>
          <Inline gap={8} justify="end">
            <Button
              variant="outline"
              disabledReason={
                pending
                  ? `Wait for the certificate to be ${isCsr ? "signed" : "generated"}`
                  : undefined
              }
              onClick={onClose}
            >
              取消
            </Button>
            <Button variant="accent" type="submit" form="kmip-client-certificate" loading={pending}>
              {isCsr ? "签发证书" : "生成证书"}
            </Button>
          </Inline>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
};
