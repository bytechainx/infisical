import { useEffect, useId, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as x509 from "@peculiar/x509";
import { CheckIcon, CircleCheckIcon, CircleXIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import { z } from "zod";

import { createNotification } from "@app/components/notifications";
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DiscardChangesAlertDialog,
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  TextArea
} from "@app/components/v3";
import { cn } from "@app/components/v3/utils";
import { useGetCaCert, useImportCaCrossSignedCert } from "@app/hooks/api";
import { useDiscardChangesGuard } from "@app/hooks/useDiscardChangesGuard";

import {
  countPemCertificates,
  formatCertificateDate,
  getFirstPemCertificate,
  getServerErrorMessage
} from "./crossSignedCertUtils";

type Props = {
  caId: string;
  caName: string;
  isReplace: boolean;
  currentCertificateChain?: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

const schema = z.object({
  certificate: z.string().trim(),
  certificateChain: z.string().trim()
});

type FormData = z.infer<typeof schema>;

type TCheckItem = { isPassed: boolean; text: string; isFixedByCsr?: boolean };

const parseCertificate = (pem: string) => {
  try {
    return new x509.X509Certificate(pem);
  } catch {
    return null;
  }
};

const checkCrossSignedCert = (
  certificatePem: string,
  certificateChainPem: string,
  caCertPem: string,
  caName: string
) => {
  const cert = parseCertificate(certificatePem);
  const caCert = parseCertificate(caCertPem);
  if (!cert || !caCert) return null;

  const firstChainPem = getFirstPemCertificate(certificateChainPem);
  const firstChainCert = firstChainPem ? parseCertificate(firstChainPem) : null;

  const isSameSubject = cert.subject === caCert.subject;
  const isSameKey = cert.publicKey.equal(caCert.publicKey);
  const issuerName = cert.issuerName.getField("CN")[0] ?? cert.issuer;
  const notAfter = formatCertificateDate(cert.notAfter);
  const isNotYetValid = cert.notBefore > new Date();

  const isCa = Boolean(cert.getExtension(x509.BasicConstraintsExtension)?.ca);

  const getSignerItem = (): TCheckItem => {
    if (cert.equal(caCert)) {
      return {
        isPassed: false,
        text: "This is the CA's own certificate. Import the cross-signed certificate your old CA signed."
      };
    }
    if (cert.notAfter <= new Date()) {
      return { isPassed: false, text: `Expired on ${notAfter}` };
    }
    return {
      isPassed: true,
      text: isNotYetValid
        ? `Signed by ${issuerName}, valid from ${formatCertificateDate(cert.notBefore)} until ${notAfter}`
        : `Signed by ${issuerName}, valid until ${notAfter}`
    };
  };

  const items: TCheckItem[] = [
    ...(countPemCertificates(certificatePem) > 1
      ? [
          {
            isPassed: false,
            text: "Paste only the cross-signed certificate here. Put the rest in Certificate Chain."
          }
        ]
      : []),
    isSameSubject
      ? { isPassed: true, text: `Same subject as ${caName}` }
      : { isPassed: false, text: "Different subject", isFixedByCsr: true },
    isSameKey
      ? { isPassed: true, text: `Same key as ${caName}` }
      : { isPassed: false, text: "Different key", isFixedByCsr: true },
    isCa
      ? { isPassed: true, text: "CA certificate" }
      : {
          isPassed: false,
          text: "Not a CA certificate. Have the old CA sign the CSR as a CA certificate."
        },
    getSignerItem(),
    ...(firstChainCert && firstChainCert.subject !== cert.issuer
      ? [
          {
            isPassed: false,
            text: `Certificate Chain doesn't start with ${issuerName}, the CA that signed this certificate`
          }
        ]
      : [])
  ];

  return {
    items,
    isMatchingCa: isSameSubject && isSameKey,
    notYetValidFrom: isNotYetValid ? formatCertificateDate(cert.notBefore) : null,
    isFixedByCsr: items.some((item) => !item.isPassed && item.isFixedByCsr),
    isPassed: items.every((item) => item.isPassed)
  };
};

export const CaCrossSignedCertImportDialog = ({
  caId,
  caName,
  isReplace,
  currentCertificateChain,
  isOpen,
  onOpenChange
}: Props) => {
  const formId = useId();
  const [serverError, setServerError] = useState<string | null>(null);

  const { data: caCert } = useGetCaCert(caId);
  const { mutateAsync: importCrossSignedCert } = useImportCaCrossSignedCert();

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { isSubmitting, isDirty }
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { certificate: "", certificateChain: "" }
  });

  useEffect(() => {
    if (isOpen) {
      reset({
        certificate: "",
        certificateChain: isReplace ? (currentCertificateChain ?? "") : ""
      });
    }
  }, [isOpen]);

  const certificateText = watch("certificate").trim();
  const certificateChainText = watch("certificateChain").trim();

  const check = useMemo(
    () =>
      certificateText && caCert
        ? checkCrossSignedCert(certificateText, certificateChainText, caCert.certificate, caName)
        : null,
    [certificateText, certificateChainText, caCert, caName]
  );

  const close = () => {
    reset();
    setServerError(null);
    onOpenChange(false);
  };

  const { confirmDiscard, isDiscardDialogOpen, requestDiscard, setIsDiscardDialogOpen } =
    useDiscardChangesGuard({ isDirty, onDiscard: close });

  const handleOpenChange = (open: boolean) => {
    if (isSubmitting) return;
    if (open) onOpenChange(true);
    else requestDiscard();
  };

  const onSubmit = async ({ certificate, certificateChain }: FormData) => {
    setServerError(null);
    try {
      await importCrossSignedCert({
        caId,
        certificate,
        certificateChain
      });
      createNotification({
        text: isReplace ? "已替换交叉签名证书" : "已导入交叉签名证书",
        type: "success"
      });
      close();
    } catch (err) {
      setServerError(getServerErrorMessage(err, "Check the certificate and try again.", true));
    }
  };

  const renderCheck = () => {
    if (serverError) {
      return (
        <Alert variant="danger">
          <CircleXIcon />
          <AlertTitle>无法导入此证书</AlertTitle>
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      );
    }

    if (!certificateText || !caCert) return null;

    if (!check) {
      return (
        <Alert variant="danger">
          <CircleXIcon />
          <AlertTitle>无法读取此证书</AlertTitle>
          <AlertDescription>
            请粘贴以 -----BEGIN CERTIFICATE----- 开头的 PEM 证书。
          </AlertDescription>
        </Alert>
      );
    }

    const getTitle = () => {
      if (check.isPassed) {
        return certificateChainText ? "Ready to import" : "Add the certificate chain to import";
      }
      if (!check.isMatchingCa) return `This certificate isn't for ${caName}`;
      return "This certificate can't be imported";
    };

    return (
      <>
        <Alert variant={check.isPassed ? "success" : "danger"}>
          {check.isPassed ? <CircleCheckIcon /> : <CircleXIcon />}
          <AlertTitle>{getTitle()}</AlertTitle>
          <AlertDescription>
            {check.isFixedByCsr && <p>让旧 CA 签名来自此 CA 的 CSR。</p>}
            <ul className="flex flex-col gap-1">
              {check.items.map((item) => (
                <li
                  key={item.text}
                  className={cn("flex items-start gap-2", item.isPassed && "text-foreground")}
                >
                  {item.isPassed ? (
                    <CheckIcon className="mt-0.5 size-3.5 shrink-0" />
                  ) : (
                    <XIcon className="mt-0.5 size-3.5 shrink-0" />
                  )}
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
        {check.isPassed && isReplace && check.notYetValidFrom && (
          <Alert variant="warning">
            <TriangleAlertIcon />
            <AlertTitle>在此之前无效 {check.notYetValidFrom}</AlertTitle>
            <AlertDescription>
              替换操作将立即移除当前的交叉签名证书。在{" "}
              {check.notYetValidFrom}，由此 CA 及其下级 CA 签发的新证书将不再携带该信息，因此仅信任旧根证书的客户端将不再信任它们。
            </AlertDescription>
          </Alert>
        )}
      </>
    );
  };

  const action = isReplace ? "Replace" : "Import";

  return (
    <>
      <Dialog open={isOpen} onOpenChange={handleOpenChange}>
        <DialogContent isPending={isSubmitting}>
          <DialogHeader>
            <DialogTitle>{action} 交叉签名证书</DialogTitle>
            <DialogDescription>
              粘贴您的旧 CA 根据此 CA 的 CSR 签发的证书。
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <form id={formId} onSubmit={handleSubmit(onSubmit)}>
              <FieldGroup>
                <Controller
                  control={control}
                  name="certificate"
                  render={({ field }) => (
                    <Field>
                      <FieldLabel htmlFor="cross-signed-certificate">
                        证书 <span className="text-danger">*</span>
                      </FieldLabel>
                      <TextArea
                        {...field}
                        onChange={(e) => {
                          setServerError(null);
                          field.onChange(e);
                        }}
                        id="cross-signed-certificate"
                        placeholder="-----BEGIN CERTIFICATE-----"
                        spellCheck={false}
                        rows={6}
                      />
                    </Field>
                  )}
                />
                <Controller
                  control={control}
                  name="certificateChain"
                  render={({ field }) => (
                    <Field>
                      <FieldLabel htmlFor="cross-signed-certificate-chain">
                        证书链 <span className="text-danger">*</span>
                      </FieldLabel>
                      <TextArea
                        {...field}
                        onChange={(e) => {
                          setServerError(null);
                          field.onChange(e);
                        }}
                        id="cross-signed-certificate-chain"
                        placeholder="-----BEGIN CERTIFICATE-----"
                        spellCheck={false}
                        rows={4}
                      />
                      <FieldDescription>
                        {isReplace && currentCertificateChain
                          ? "已预填当前证书链。如果新证书由其他 CA 签发，请将其替换。"
                          : "旧 CA 的证书，从签署交叉签名证书的 CA 开始，到其根 CA 结束。如果由旧根 CA 直接签署，请粘贴旧根 CA 的证书。"}
                      </FieldDescription>
                    </Field>
                  )}
                />
                {renderCheck()}
              </FieldGroup>
            </form>
          </DialogBody>
          <DialogFooter>
            <Button
              variant="ghost"
              type="button"
              isDisabled={isSubmitting}
              onClick={() => handleOpenChange(false)}
            >
              取消
            </Button>
            <Button
              variant="project"
              type="submit"
              form={formId}
              isPending={isSubmitting}
              isDisabled={!check?.isPassed || !certificateChainText || Boolean(serverError)}
            >
              {action}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <DiscardChangesAlertDialog
        open={isDiscardDialogOpen}
        onOpenChange={setIsDiscardDialogOpen}
        onDiscard={confirmDiscard}
        title="放弃更改？"
        description="您粘贴的证书将会丢失。"
      />
    </>
  );
};
