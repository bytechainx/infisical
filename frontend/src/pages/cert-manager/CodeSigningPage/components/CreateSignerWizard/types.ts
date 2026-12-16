import { CaType } from "@app/hooks/api/ca/enums";
import { CertKeySource, SignerKeyAlgorithm, SignerMemberRole } from "@app/hooks/api/signers";

import { ExternalOrderMode } from "../../../components/DigiCertExistingOrderField";
import { PkiDocsUrls } from "../../../pki-docs-urls";

export type CaGroup = "internal" | "external";
export type CaOption = {
  id: string;
  name: string;
  groupType: CaGroup;
  caType: CaType;
  digicert?: { appConnectionId: string; organizationId: number; productNameId: string };
  adcs?: { appConnectionId: string };
};

export type MemberOption = { value: string; label: string };
export type ApproverOption = { value: string; label: string; kind: "user" | "group" };

export const approverOptionKey = (o: ApproverOption | { kind: "user" | "group"; value: string }) =>
  `${o.kind}:${o.value}`;

export type MemberKind = "user" | "identity" | "group";

export const KIND_LABEL: Record<MemberKind, string> = {
  user: "User",
  identity: "Machine Identity",
  group: "Group"
};

export type PendingMember = {
  kind: MemberKind;
  id: string;
  label: string;
  role: SignerMemberRole;
};

export type PolicyStep = {
  key: string;
  name: string;
  approverUserIds: string[];
  approverGroupIds: string[];
  requiredApprovals: number;
};

export type WizardState = {
  name: string;
  description: string;
  caId: string;
  commonName: string;
  certificateTtlDays: number;
  certificateRenewBeforeDays: number | null;
  keyAlgorithm: SignerKeyAlgorithm;
  keySource: CertKeySource;
  hsmConnectorId: string | null;
  externalOrderId: string | null;
  externalOrderMode: ExternalOrderMode;
  hsmKeyLabel: string;
  hsmKeyId: string;
  hsmKeyIdRequired: boolean;
  hsmKeyUnresolved: boolean;
  adcsTemplate: string;
  pendingMembers: PendingMember[];
  policySteps: PolicyStep[];
  maxSignings: number | null;
  maxWindowDuration: string | null;
};

export const INITIAL_WIZARD_STATE: WizardState = {
  name: "",
  description: "",
  caId: "",
  commonName: "",
  certificateTtlDays: 365,
  certificateRenewBeforeDays: null,
  keyAlgorithm: SignerKeyAlgorithm.RSA_3072,
  keySource: CertKeySource.Infisical,
  hsmConnectorId: null,
  externalOrderId: null,
  externalOrderMode: ExternalOrderMode.Reissue,
  hsmKeyLabel: "",
  hsmKeyId: "",
  hsmKeyIdRequired: false,
  hsmKeyUnresolved: false,
  adcsTemplate: "",
  pendingMembers: [],
  policySteps: [],
  maxSignings: null,
  maxWindowDuration: null
};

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
    shortDescription: "Name and description",
    title: "基础",
    subtitle: "为此签名者命名，并备注其用途。",
    rightLabel: "BASICS",
    rightDescription:
      "A clear name and description help your team identify what this signer is used for.",
    docsUrl: PkiDocsUrls.codeSigning.signers.basics
  },
  {
    name: "Certificate",
    shortDescription: "CA and identity",
    title: "证书",
    subtitle: "选择签发 CA 以及证书的名称和有效期。",
    rightLabel: "CERTIFICATE",
    rightDescription:
      "Select the CA that issues the certificate and the name shown on it. You can change the name or validity later; doing so reissues the certificate.",
    docsUrl: PkiDocsUrls.codeSigning.signers.certificate
  },
  {
    name: "Signing Key",
    shortDescription: "Key storage and algorithm",
    title: "签名密钥",
    subtitle: "选择密钥来源与算法。",
    rightLabel: "SIGNING KEY",
    rightDescription:
      "Choose the key source and algorithm. Some CAs require an HSM-backed key and lock this selection.",
    docsUrl: PkiDocsUrls.codeSigning.signers.certificate
  },
  {
    name: "Members",
    shortDescription: "Who can sign",
    title: "成员",
    subtitle: "添加可使用此签名者的用户、机器身份或用户组。",
    rightLabel: "MEMBERS",
    rightDescription:
      "Choose who gets access. Each member has a role: Administrators manage the signer, Operators sign artifacts, Auditors read activity but cannot sign.",
    docsUrl: PkiDocsUrls.codeSigning.signers.members
  },
  {
    name: "Approval Policy",
    shortDescription: "How approval works",
    title: "审批策略",
    subtitle: "决定签名是否需要审批、由谁审批以及每次审批允许的操作。",
    rightLabel: "APPROVAL POLICY",
    rightDescription:
      "When approval is on, members ask before signing. Steps run in order with approvers per step. Limits cap how many signatures and how long each approval is valid.",
    docsUrl: PkiDocsUrls.codeSigning.approvals.policy
  }
];

export const NO_WINDOW_LIMIT = "__no_limit__";

export const WINDOW_DURATION_OPTIONS = [
  { label: "无限制", value: NO_WINDOW_LIMIT },
  { label: "1 小时", value: "1h" },
  { label: "8 小时", value: "8h" },
  { label: "24 小时", value: "24h" },
  { label: "7 天", value: "7d" },
  { label: "30 天", value: "30d" }
];

let stepCounter = 0;
export const makeStepKey = () => {
  stepCounter += 1;
  return `step-${Date.now()}-${stepCounter}`;
};
