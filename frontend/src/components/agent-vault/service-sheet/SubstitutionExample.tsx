import { ArrowDownIcon } from "lucide-react";

const PLACEHOLDER = "__API_TOKEN__";
const REAL_VALUE = "sk_live_••••4f2a";

const Token = ({ children, isResolved }: { children: string; isResolved?: boolean }) => (
  <span
    className={`rounded-xs px-1 ${
      isResolved ? "bg-success/10 text-success" : "bg-foreground/10 text-foreground"
    }`}
  >
    {children}
  </span>
);

const Wire = ({
  title,
  isResolved,
  token
}: {
  title: string;
  isResolved?: boolean;
  token: string;
}) => (
  <div className="overflow-hidden rounded-md border border-border">
    <div className="flex items-center gap-1.5 border-b border-border bg-container px-2.5 py-1.5 font-mono text-[10px] text-muted">
      {title}
    </div>
    <div className="flex flex-col gap-1 px-2.5 py-2 font-mono text-[11px] break-all text-foreground">
      <p>
        GET /v1/keys/
        <Token isResolved={isResolved}>{token}</Token>
      </p>
      <p>
        Authorization: Bearer <Token isResolved={isResolved}>{token}</Token>
      </p>
    </div>
  </div>
);

export const SubstitutionExample = () => (
  <div className="flex flex-col gap-2">
    <p className="text-xs text-foreground">
      应在何处将占位符替换为真实值？
    </p>
    <Wire title="Agent 发送" token={PLACEHOLDER} />
    <p className="flex items-center gap-1.5 text-[11px] text-muted">
      <ArrowDownIcon className="size-3 shrink-0" />
      Infisical 会代入您选择的部分
    </p>
    <Wire title="服务接收" token={REAL_VALUE} isResolved />
    <p className="text-[11px] text-muted">
      此示例需要 <span className="text-foreground">URL 路径</span> 和{" "}
      <span className="text-foreground">请求头</span>.
    </p>
  </div>
);
