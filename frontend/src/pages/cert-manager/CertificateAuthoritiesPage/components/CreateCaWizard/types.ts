import { PkiDocsUrls } from "../../../pki-docs-urls";

export type HsmConnectorOption = { id: string; name: string; slotLabel: string };

export type WizardStep = {
  name: string;
  shortDescription: string;
  title: string;
  subtitle: string;
  rightLabel: string;
  rightDescription: string;
  docsUrl: string;
};

export const STEPS: WizardStep[] = [
  {
    name: "Basics",
    shortDescription: "Name and type",
    title: "基础",
    subtitle: "为证书颁发机构命名，并选择它是根 CA 还是中间 CA。",
    rightLabel: "BASICS",
    rightDescription:
      "The name identifies the CA inside Infisical. A Root CA is self-signed and active immediately. An Intermediate CA is created pending a certificate, then signed by a parent CA after you generate its CSR. Delete Protection blocks deleting the CA until you turn it off.",
    docsUrl: PkiDocsUrls.ca.internal
  },
  {
    name: "Subject",
    shortDescription: "Distinguished name",
    title: "主题",
    subtitle: "嵌入在 CA 证书中的专有名称（DN）。",
    rightLabel: "SUBJECT",
    rightDescription:
      "The Common Name, Organization, and related fields make up the Distinguished Name that identifies this CA on every certificate it issues. At least one field is required.",
    docsUrl: PkiDocsUrls.ca.internal
  },
  {
    name: "Key & Validity",
    shortDescription: "Source, algorithm, validity",
    title: "密钥与有效期",
    subtitle: "选择签名密钥的生成位置以及 CA 的有效期。",
    rightLabel: "KEY & VALIDITY",
    rightDescription:
      "Pick the key source: Infisical generates and manages the keypair, HSM keeps it inside your own Hardware Security Module, and AWS KMS creates it in your AWS account. With HSM and AWS KMS, every signature is performed there. HSM offers only the ECDSA composite combinations. Root CAs are self-signed immediately, so their validity and path length are set here.",
    docsUrl: PkiDocsUrls.ca.internal
  },
  {
    name: "Distribution",
    shortDescription: "Revocation endpoints",
    title: "分布",
    subtitle: "配置客户端如何检查此 CA 颁发的证书是否已吊销。",
    rightLabel: "DISTRIBUTION",
    rightDescription:
      "Certificates issued by this CA carry revocation endpoints so clients can check their status. OCSP answers for one certificate at a time, while a CRL lists every certificate this CA has revoked. The Infisical-managed CRL endpoint is included by default; add backup URLs or disable the managed one as needed. CRL validity is how long each CRL is valid, 7 days by default.",
    docsUrl: PkiDocsUrls.ca.internal
  }
];
