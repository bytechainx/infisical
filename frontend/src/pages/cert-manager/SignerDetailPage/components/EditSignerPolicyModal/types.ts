import { PkiDocsUrls } from "../../../pki-docs-urls";

export type ApproverKind = "user" | "group";
export type ApproverOption = { value: string; label: string; kind: ApproverKind };

export type StepDraft = {
  key: string;
  name: string;
  approvers: ApproverOption[];
  requiredApprovals: number;
};

export const approverKey = (kind: ApproverKind, id: string) => `${kind}:${id}`;

export const APPROVERS_STEP = {
  title: "审批人",
  subtitle: "审批人",
  docsUrl: PkiDocsUrls.codeSigning.approvals.approvers
} as const;
export const LIMITS_STEP = {
  title: "审批限制",
  subtitle: "每次审批允许的操作",
  docsUrl: PkiDocsUrls.codeSigning.approvals.limits
} as const;

export const NO_WINDOW_LIMIT = "__no_limit__";
export const WINDOW_DURATION_OPTIONS = [
  { label: "无限制", value: NO_WINDOW_LIMIT },
  { label: "1 小时", value: "1h" },
  { label: "8 小时", value: "8h" },
  { label: "24 小时", value: "24h" },
  { label: "7 天", value: "7d" },
  { label: "30 天", value: "30d" }
];

export const newStepDraft = (): StepDraft => ({
  key: crypto.randomUUID(),
  name: "",
  approvers: [],
  requiredApprovals: 1
});
