import { useId, useMemo, useState } from "react";
import { Alert } from "@infisical/cipher/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  DiscardChangesAlertDialog
} from "@infisical/cipher/ui/alert-dialog";
import { Badge } from "@infisical/cipher/ui/badge";
import { Button } from "@infisical/cipher/ui/button";
import { Card } from "@infisical/cipher/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@infisical/cipher/ui/dialog";
import { DocumentationLink } from "@infisical/cipher/ui/documentation-link";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@infisical/cipher/ui/dropdown-menu";
import { EmptyState } from "@infisical/cipher/ui/empty";
import { Field } from "@infisical/cipher/ui/field";
import { Icon } from "@infisical/cipher/ui/icon";
import { Inline, Stack } from "@infisical/cipher/ui/layout";
import { DataList } from "@infisical/cipher/ui/list";
import { Loader } from "@infisical/cipher/ui/loader";
import { Snippet } from "@infisical/cipher/ui/snippet";
import { Textarea } from "@infisical/cipher/ui/textarea";
import * as x509 from "@peculiar/x509";
import { differenceInCalendarDays, format } from "date-fns";

import { CrossSignedCertificatesUpgradeIntent } from "@app/components/license/UpgradeGate/upgrade-intents";
import { ProjectPermissionCertificateAuthorityActions } from "@app/context/ProjectPermissionContext/types";
import { downloadTxtFile } from "@app/helpers/download";
import { CaStatus } from "@app/hooks/api/ca/enums";
import type {
  TCaCrossSignedCertificate,
  TInternalCertificateAuthority
} from "@app/hooks/api/ca/types";

import { errorMessage, failed, saved } from "../../access/toast";
import { useV4Adapter } from "../../data/adapters";
import { useUpgradeGate } from "../../license/useUpgradeGate";
import { caBlock, useCaScope } from "../CertificateAuthoritiesPage/scope";

const EXPIRY_WARNING_DAYS = 30;
const PEM_CERTIFICATE = /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g;

const utcDate = (value: Date | string) => new Date(value).toISOString().slice(0, 10);

const parse = (pem: string) => {
  try {
    return new x509.X509Certificate(pem);
  } catch {
    return null;
  }
};

const commonName = (name: x509.Name, fallback: string) => name.getField("CN")[0] ?? fallback;

const summarize = (crossSigned: TCaCrossSignedCertificate) => {
  const cert = new x509.X509Certificate(crossSigned.certificate);
  const chain = crossSigned.certificateChain.match(PEM_CERTIFICATE) ?? [];
  const topPem = chain[chain.length - 1];
  const top = topPem ? new x509.X509Certificate(topPem) : null;
  const notBefore = new Date(crossSigned.notBefore);
  const notAfter = new Date(crossSigned.notAfter);
  const now = new Date();
  const issuerName = commonName(cert.issuerName, crossSigned.issuer);
  const topName = top ? commonName(top.subjectName, top.subject) : null;
  return {
    issuerName,
    chainRootName: top && top.subject !== cert.issuer ? topName : null,
    trustedRootName: topName ?? issuerName,
    notBefore,
    notAfter,
    daysLeft: differenceInCalendarDays(notAfter, now),
    isExpired: notAfter <= now,
    isNotYetValid: notBefore > now
  };
};

type Summary = ReturnType<typeof summarize>;

const expiresIn = (days: number) => {
  if (days <= 0) return "Expires today";
  return days === 1 ? "Expires in 1 day" : `Expires in ${days} days`;
};

const statusOf = (summary: Summary) => {
  const root = summary.trustedRootName;
  if (summary.isExpired)
    return {
      tone: "bad" as const,
      label: "已过期",
      alert: {
        title: `已于 ${utcDate(summary.notAfter)} 过期`,
        body: `Clients that only trust ${root} no longer trust certificates from this CA and the CAs under it, including ones already issued. Import a new cross-signed certificate, then renew the certificates those clients use.`
      }
    };
  if (summary.isNotYetValid) {
    const from = utcDate(summary.notBefore);
    return {
      tone: "warn" as const,
      label: `${from} 起生效`,
      alert: {
        title: "尚未生效",
        body: `New certificates from this CA and the CAs under it carry it from ${from}. Until then, clients that only trust ${root} won't trust them.`
      }
    };
  }
  if (summary.daysLeft <= EXPIRY_WARNING_DAYS)
    return {
      tone: "warn" as const,
      label: expiresIn(summary.daysLeft),
      alert: {
        title: "在过期前替换",
        body: `It expires on ${utcDate(summary.notAfter)}. After that, clients that only trust ${root} stop trusting certificates from this CA and the CAs under it, including ones already issued. Replace it, then renew certificates that are valid past that date.`
      }
    };
  return { tone: "ok" as const, label: "启用", alert: null };
};

const check = (certificatePem: string, chainPem: string, caPem: string, caName: string) => {
  const cert = parse(certificatePem);
  const ca = parse(caPem);
  if (!cert || !ca) return null;
  const firstChainPem = chainPem.match(
    /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/
  )?.[0];
  const firstChain = firstChainPem ? parse(firstChainPem) : null;
  const sameSubject = cert.subject === ca.subject;
  const sameKey = cert.publicKey.equal(ca.publicKey);
  const issuerName = cert.issuerName.getField("CN")[0] ?? cert.issuer;
  const notAfter = utcDate(cert.notAfter);
  const notYetValid = cert.notBefore > new Date();
  const isCa = Boolean(cert.getExtension(x509.BasicConstraintsExtension)?.ca);
  const signer = () => {
    if (cert.equal(ca))
      return {
        passed: false,
        text: "This is the CA's own certificate. Import the cross-signed certificate your old CA signed."
      };
    if (cert.notAfter <= new Date()) return { passed: false, text: `Expired on ${notAfter}` };
    return {
      passed: true,
      text: notYetValid
        ? `Signed by ${issuerName}, valid from ${utcDate(cert.notBefore)} until ${notAfter}`
        : `Signed by ${issuerName}, valid until ${notAfter}`
    };
  };
  const items: { passed: boolean; text: string; fixedByCsr?: boolean }[] = [
    ...((certificatePem.match(/-----BEGIN CERTIFICATE-----/g) ?? []).length > 1
      ? [
          {
            passed: false,
            text: "Paste only the cross-signed certificate here. Put the rest in Certificate chain."
          }
        ]
      : []),
    sameSubject
      ? { passed: true, text: `Same subject as ${caName}` }
      : { passed: false, text: "Different subject", fixedByCsr: true },
    sameKey
      ? { passed: true, text: `Same key as ${caName}` }
      : { passed: false, text: "Different key", fixedByCsr: true },
    isCa
      ? { passed: true, text: "CA certificate" }
      : {
          passed: false,
          text: "Not a CA certificate. Have the old CA sign the CSR as a CA certificate."
        },
    signer(),
    ...(firstChain && firstChain.subject !== cert.issuer
      ? [
          {
            passed: false,
            text: `Certificate chain doesn't start with ${issuerName}, the CA that signed this certificate`
          }
        ]
      : [])
  ];
  return {
    items,
    matchingCa: sameSubject && sameKey,
    notYetValidFrom: notYetValid ? utcDate(cert.notBefore) : null,
    fixedByCsr: items.some((item) => !item.passed && item.fixedByCsr),
    passed: items.every((item) => item.passed)
  };
};

const CsrDialog = ({
  ca,
  open,
  onClose
}: {
  ca: TInternalCertificateAuthority;
  open: boolean;
  onClose: () => void;
}) => {
  const {
    data: csr,
    isPending,
    error
  } = useV4Adapter("certificateAuthorities").useCaCsr(ca.id, undefined, { enabled: open });
  const subject = useMemo(() => (csr ? new x509.Pkcs10CertificateRequest(csr).subject : ""), [csr]);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>生成 CSR</DialogTitle>
          <DialogDescription>让您的旧 CA 将此 CSR 签名为 CA 证书。</DialogDescription>
        </DialogHeader>
        {isPending && !error && <Loader label="正在生成 CSR" />}
        {Boolean(error) && (
          <Alert tone="bad" title="无法生成 CSR">
            {errorMessage(error) ?? "请重试。"}
          </Alert>
        )}
        {csr && (
          <Stack gap={16}>
            <DataList
              variant="props"
              density="compact"
              items={[["Subject", <code key="subject">{subject}</code>]]}
            />
            <Field label="CSR" wide>
              <Snippet label="CSR" value={csr} maxLines={8} size="sm" />
            </Field>
          </Stack>
        )}
        <DialogFooter>
          <Button
            variant="accent"
            icon="download"
            disabledReason={csr ? undefined : "The CSR isn't ready yet"}
            onClick={() => csr && downloadTxtFile(`${ca.name}.csr`, csr)}
          >
            下载
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

type CheckResult = NonNullable<ReturnType<typeof check>>;

const checkTitle = (result: CheckResult, caName: string, hasChain: boolean) => {
  if (result.passed) return hasChain ? "Ready to import" : "Add the certificate chain to import";
  return result.matchingCa
    ? "This certificate can't be imported"
    : `This certificate isn't for ${caName}`;
};

const importBlock = (result: CheckResult | null, hasChain: boolean, serverError?: string) => {
  if (!result?.passed) return "Paste a cross-signed certificate that passes every check";
  if (!hasChain) return "Add the certificate chain";
  return serverError ? "Fix the certificate and try again" : undefined;
};

const CheckAlert = ({
  result,
  caName,
  hasChain
}: {
  result: CheckResult;
  caName: string;
  hasChain: boolean;
}) => (
  <Alert tone={result.passed ? "ok" : "bad"} title={checkTitle(result, caName, hasChain)}>
    <Stack gap={4}>
      {result.fixedByCsr && <span>让旧 CA 签名来自此 CA 的 CSR。</span>}
      {result.items.map((item) => (
        <Inline key={item.text} gap={8} align="center">
          <Icon name={item.passed ? "check" : "x"} />
          {item.text}
        </Inline>
      ))}
    </Stack>
  </Alert>
);

const ImportFeedback = ({
  serverError,
  unreadable,
  result,
  replacing,
  caName,
  hasChain
}: {
  serverError?: string;
  unreadable: boolean;
  result: CheckResult | null;
  replacing: boolean;
  caName: string;
  hasChain: boolean;
}) => {
  if (serverError)
    return (
      <Alert tone="bad" title="无法导入此证书">
        {serverError}
      </Alert>
    );
  if (unreadable)
    return (
      <Alert tone="bad" title="无法读取此证书">
        请粘贴以 -----BEGIN CERTIFICATE----- 开头的 PEM 证书。
      </Alert>
    );
  if (!result) return null;
  const from = result.passed && replacing ? result.notYetValidFrom : null;
  return (
    <>
      <CheckAlert result={result} caName={caName} hasChain={hasChain} />
      {from && (
        <Alert tone="warn" title={`${from} 起生效`}>
          {`替换将立即移除当前的交叉签名证书。在 ${from} 之前，由此 CA 及其下级 CA 签发的新证书将不再携带该证书，因此仅信任旧根证书的客户端将不再信任这些新证书。`}
        </Alert>
      )}
    </>
  );
};

const ImportFields = ({
  certificate,
  chain,
  prefilled,
  onCertificateChange,
  onChainChange
}: {
  certificate: string;
  chain: string;
  prefilled: boolean;
  onCertificateChange: (value: string) => void;
  onChainChange: (value: string) => void;
}) => (
  <>
    <Field label="交叉签名证书" wide>
      <Textarea
        value={certificate}
        mono
        rows={6}
        spellCheck={false}
        placeholder="-----BEGIN CERTIFICATE-----"
        onChange={(event) => onCertificateChange(event.target.value)}
      />
    </Field>
    <Field
      label="证书链"
      description={
        prefilled
          ? "已预填当前证书链。如果新证书由其他 CA 签发，请将其替换。"
          : "旧 CA 的证书，从签署交叉签名证书的 CA 一直到其根 CA。"
      }
      wide
    >
      <Textarea
        value={chain}
        mono
        rows={4}
        spellCheck={false}
        placeholder="-----BEGIN CERTIFICATE-----"
        onChange={(event) => onChainChange(event.target.value)}
      />
    </Field>
  </>
);

const useCrossSignedDraft = (
  ca: TInternalCertificateAuthority,
  replacing: boolean,
  currentChain?: string
) => {
  const { data: caCert } = useV4Adapter("certificateAuthorities").useCaCert(ca.id);
  const initialChain = replacing ? (currentChain ?? "") : "";
  const [certificate, setCertificate] = useState("");
  const [chain, setChain] = useState<string>();
  const [serverError, setServerError] = useState<string>();
  const chainValue = chain ?? initialChain;
  const certificateText = certificate.trim();
  const chainText = chainValue.trim();
  const result = useMemo(
    () =>
      certificateText && caCert
        ? check(certificateText, chainText, caCert.certificate, ca.name)
        : null,
    [certificateText, chainText, caCert, ca.name]
  );
  const reset = () => {
    setCertificate("");
    setChain(undefined);
    setServerError(undefined);
  };
  return {
    certificate,
    chainValue,
    certificateText,
    chainText,
    result,
    unreadable: Boolean(certificateText && caCert && !result),
    dirty: Boolean(certificate) || chainValue !== initialChain,
    serverError,
    setServerError,
    setCertificate: (value: string) => {
      setServerError(undefined);
      setCertificate(value);
    },
    setChain: (value: string) => {
      setServerError(undefined);
      setChain(value);
    },
    reset
  };
};

const ImportDialog = ({
  ca,
  replacing,
  currentChain,
  open,
  onClose
}: {
  ca: TInternalCertificateAuthority;
  replacing: boolean;
  currentChain?: string;
  open: boolean;
  onClose: () => void;
}) => {
  const importCert = useV4Adapter("certificateAuthorities").useImportCaCrossSignedCert();
  const formId = useId();
  const draft = useCrossSignedDraft(ca, replacing, currentChain);
  const [discarding, setDiscarding] = useState(false);
  const action = replacing ? "Replace" : "Import";

  const close = () => {
    draft.reset();
    onClose();
  };

  const requestClose = () => (draft.dirty ? setDiscarding(true) : close());

  const submit = async () => {
    draft.setServerError(undefined);
    try {
      await importCert.mutateAsync({
        caId: ca.id,
        certificate: draft.certificateText,
        certificateChain: draft.chainText
      });
      saved(`Cross-signed certificate ${replacing ? "replaced" : "imported"}`);
      close();
    } catch (error) {
      draft.setServerError(errorMessage(error) ?? "Check the certificate and try again.");
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => !next && !importCert.isPending && requestClose()}>
        <DialogContent pending={importCert.isPending}>
          <DialogHeader>
            <DialogTitle>{`${action} 交叉签名证书`}</DialogTitle>
            <DialogDescription>
              粘贴您的旧 CA 根据此 CA 的 CSR 签发的证书。
            </DialogDescription>
          </DialogHeader>
          <form
            id={formId}
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <Stack gap={16}>
              <ImportFields
                certificate={draft.certificate}
                chain={draft.chainValue}
                prefilled={replacing && Boolean(currentChain)}
                onCertificateChange={draft.setCertificate}
                onChainChange={draft.setChain}
              />
              <ImportFeedback
                serverError={draft.serverError}
                unreadable={draft.unreadable}
                result={draft.result}
                replacing={replacing}
                caName={ca.name}
                hasChain={Boolean(draft.chainText)}
              />
            </Stack>
          </form>
          <DialogFooter>
            <Button
              variant="accent"
              type="submit"
              form={formId}
              loading={importCert.isPending}
              disabledReason={importBlock(
                draft.result,
                Boolean(draft.chainText),
                draft.serverError
              )}
            >
              {action}
            </Button>
            <Button
              variant="outline"
              disabledReason={
                importCert.isPending ? `Wait for the ${action.toLowerCase()} to finish` : undefined
              }
              onClick={requestClose}
            >
              取消
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <DiscardChangesAlertDialog
        open={discarding}
        onOpenChange={setDiscarding}
        onDiscard={() => {
          setDiscarding(false);
          close();
        }}
        description="您粘贴的证书将会丢失。"
      />
    </>
  );
};

const RemoveDialog = ({
  ca,
  trustedRootName,
  open,
  onClose
}: {
  ca: TInternalCertificateAuthority;
  trustedRootName: string;
  open: boolean;
  onClose: () => void;
}) => {
  const remove = useV4Adapter("certificateAuthorities").useDeleteCaCrossSignedCert();
  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && onClose()}>
      <AlertDialogContent tone="danger" pending={remove.isPending}>
        <AlertDialogHeader>
          <AlertDialogTitle>确定要移除交叉签名证书吗？</AlertDialogTitle>
          <AlertDialogDescription>
            {`仅信任 ${trustedRootName} 的客户端将不再信任来自 ${ca.name} 或其下级 CA 的新证书。已签发的证书不会受影响。`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            loading={remove.isPending}
            onClick={async (event) => {
              event.preventDefault();
              try {
                await remove.mutateAsync({ caId: ca.id });
                saved("Cross-signed certificate removed");
                onClose();
              } catch (error) {
                failed("Could not remove the cross-signed certificate", error);
              }
            }}
          >
            移除
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

type Popup = "csr" | "import" | "remove";

const useCrossSignedBlocks = (ca: TInternalCertificateAuthority) => {
  const { permission } = useCaScope();
  const active = ca.status === CaStatus.ACTIVE;
  const inactive = active ? undefined : "Enable this CA first";
  const csrBlock =
    inactive ??
    (caBlock(permission, ProjectPermissionCertificateAuthorityActions.Create, ca.name) &&
      "You don't have permission to generate a CSR for this CA");
  const manageBlock =
    caBlock(permission, ProjectPermissionCertificateAuthorityActions.IssueCACertificate, ca.name) ??
    caBlock(permission, ProjectPermissionCertificateAuthorityActions.Edit, ca.name);
  return { csrBlock: csrBlock || undefined, manageBlock, replaceBlock: inactive ?? manageBlock };
};

type Blocks = ReturnType<typeof useCrossSignedBlocks>;

const CrossSignedMenu = ({
  ca,
  crossSigned,
  blocks,
  onOpen
}: {
  ca: TInternalCertificateAuthority;
  crossSigned: TCaCrossSignedCertificate;
  blocks: Blocks;
  onOpen: (popup: Popup) => void;
}) => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="icon-row" icon="more" iconOnly>
        交叉签名证书选项
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      <DropdownMenuItem
        onSelect={() => downloadTxtFile(`${ca.name}-cross-signed.pem`, crossSigned.certificate)}
      >
        <Icon name="download" />
        下载证书
      </DropdownMenuItem>
      <DropdownMenuItem
        onSelect={() =>
          downloadTxtFile(`${ca.name}-cross-signed-chain.pem`, crossSigned.certificateChain)
        }
      >
        <Icon name="download" />
        下载证书链
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem disabledReason={blocks.csrBlock} onSelect={() => onOpen("csr")}>
        <Icon name="file" />
        生成 CSR
      </DropdownMenuItem>
      <DropdownMenuItem disabledReason={blocks.replaceBlock} onSelect={() => onOpen("import")}>
        <Icon name="upload" />
        替换
      </DropdownMenuItem>
      <DropdownMenuItem
        variant="destructive"
        disabledReason={blocks.manageBlock}
        onSelect={() => onOpen("remove")}
      >
        <Icon name="trash" />
        移除
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
);

const CrossSignedEmpty = ({
  blocks,
  onOpen
}: {
  blocks: Blocks;
  onOpen: (popup: Popup) => void;
}) => (
  <EmptyState
    size="sm"
    media="bare"
    icon="cert"
    title="无交叉签名证书"
    description="让您的旧 CA 签名此 CA 证书的副本，以便仅信任旧 CA 的客户端接受其证书。"
    actions={
      <>
        <Button
          variant="outline"
          icon="file"
          disabledReason={blocks.csrBlock}
          onClick={() => onOpen("csr")}
        >
          生成 CSR
        </Button>
        <Button
          variant="primary"
          icon="upload"
          disabledReason={blocks.manageBlock}
          onClick={() => onOpen("import")}
        >
          导入证书
        </Button>
      </>
    }
  />
);

const CrossSignedSummary = ({
  crossSigned,
  summary
}: {
  crossSigned: TCaCrossSignedCertificate;
  summary: Summary;
}) => {
  const status = statusOf(summary);
  return (
    <Stack gap={16}>
      {status.alert && (
        <Alert tone={status.tone} title={status.alert.title}>
          {status.alert.body}
        </Alert>
      )}
      <DataList
        variant="props"
        density="compact"
        items={[
          ["Signed by", summary.issuerName],
          [
            "Status",
            <Badge key="status" size="sm" tone={status.tone} dot>
              {status.label}
            </Badge>
          ],
          ["Not before", format(summary.notBefore, "yyyy-MM-dd")],
          ["Not after", format(summary.notAfter, "yyyy-MM-dd")],
          ["Serial number", <code key="serial">{crossSigned.serialNumber.toUpperCase()}</code>],
          ...(summary.chainRootName ? [["Chain root", summary.chainRootName] as const] : [])
        ]}
      />
    </Stack>
  );
};

const CrossSignedBody = ({
  crossSigned,
  summary,
  isPending,
  error,
  blocks,
  onOpen
}: {
  crossSigned?: TCaCrossSignedCertificate | null;
  summary: Summary | null;
  isPending: boolean;
  error: unknown;
  blocks: Blocks;
  onOpen: (popup: Popup) => void;
}) => {
  if (isPending) return <Loader label="正在加载交叉签名证书" />;
  if (error)
    return (
      <Alert tone="bad" title="无法加载交叉签名证书">
        {errorMessage(error) ?? "请重试。"}
      </Alert>
    );
  if (!crossSigned || !summary) return <CrossSignedEmpty blocks={blocks} onOpen={onOpen} />;
  return <CrossSignedSummary crossSigned={crossSigned} summary={summary} />;
};

export const CrossSignedCertificateCard = ({
  ca,
  entitled,
  docs
}: {
  ca: TInternalCertificateAuthority;
  entitled: boolean;
  docs: string;
}) => {
  const {
    data: crossSigned,
    isPending,
    error
  } = useV4Adapter("certificateAuthorities").useCaCrossSignedCert(ca.id, true);
  const blocks = useCrossSignedBlocks(ca);
  const { openUpgradeGate, upgradeGate } = useUpgradeGate();
  const [popup, setPopup] = useState<Popup>();
  const summary = useMemo(() => (crossSigned ? summarize(crossSigned) : null), [crossSigned]);
  if (ca.status !== CaStatus.ACTIVE && !crossSigned) return null;

  const open = (next: Popup) => {
    if (next === "import" && !entitled) {
      openUpgradeGate({
        intent: CrossSignedCertificatesUpgradeIntent,
        paywallKey: "cert-manager.cross-signed-certificates"
      });
      return;
    }
    setPopup(next);
  };

  return (
    <>
      <Card
        variant="framed"
        title="交叉签名证书"
        badges={
          <>
            <DocumentationLink href={docs} subject="Cross-signed certificates" />
            {!entitled && (
              <Badge size="sm" tone="info">
                企业版
              </Badge>
            )}
          </>
        }
        hint="Keeps clients that trust your old CA working while you migrate."
        action={
          crossSigned && (
            <CrossSignedMenu ca={ca} crossSigned={crossSigned} blocks={blocks} onOpen={open} />
          )
        }
      >
        <CrossSignedBody
          crossSigned={crossSigned}
          summary={summary}
          isPending={isPending}
          error={error}
          blocks={blocks}
          onOpen={open}
        />
      </Card>
      <CsrDialog ca={ca} open={popup === "csr"} onClose={() => setPopup(undefined)} />
      <ImportDialog
        key={crossSigned?.serialNumber ?? "none"}
        ca={ca}
        replacing={Boolean(crossSigned)}
        currentChain={crossSigned?.certificateChain}
        open={popup === "import"}
        onClose={() => setPopup(undefined)}
      />
      <RemoveDialog
        ca={ca}
        trustedRootName={summary?.trustedRootName ?? "the old root"}
        open={popup === "remove"}
        onClose={() => setPopup(undefined)}
      />
      {upgradeGate}
    </>
  );
};
