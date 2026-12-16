import { ReactNode } from "react";
import { ExternalLink } from "lucide-react";

import {
  Badge,
  Button,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@app/components/v3";
import { BillingOverview } from "@app/hooks/api";

import { fmtMoneyCents, formatAddressLines, taxTypeLabel } from "../billing-format";
import { CardEmpty } from "./shared";

type BillingSheetProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  title: string;
  description: string;
  action?: ReactNode;
  children: ReactNode;
};

const BillingSheet = ({
  isOpen,
  onOpenChange,
  title,
  description,
  action,
  children
}: BillingSheetProps) => (
  <Sheet open={isOpen} onOpenChange={onOpenChange}>
    <SheetContent>
      <SheetHeader>
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription>{description}</SheetDescription>
      </SheetHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-4">{children}</div>
      {action && <SheetFooter>{action}</SheetFooter>}
    </SheetContent>
  </Sheet>
);

const DetailField = ({ label, children }: { label: string; children: ReactNode }) => (
  <div>
    <div className="mb-1 text-xs text-label">{label}</div>
    <div className="text-sm text-foreground">{children}</div>
  </div>
);

type SheetProps = {
  overview: BillingOverview;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
};

export const PaymentSheet = ({
  overview,
  isOpen,
  onOpenChange,
  canManage,
  onUpdate
}: SheetProps & { canManage: boolean; onUpdate: () => void }) => (
  <BillingSheet
    isOpen={isOpen}
    onOpenChange={onOpenChange}
    title="付款方式"
    description="用于支付订阅和用量费用的银行卡。"
    action={
      canManage && (
        <Button variant="outline" onClick={onUpdate}>
          {overview.payment ? "更新付款方式" : "添加付款方式"}
        </Button>
      )
    }
  >
    {overview.payment ? (
      <>
        <DetailField label="银行卡">
          {overview.payment.brand.toUpperCase()} 结尾为 {overview.payment.last4}
        </DetailField>
        <DetailField label="到期">
          {String(overview.payment.expMonth).padStart(2, "0")} /{" "}
          {String(overview.payment.expYear).slice(-2)}
        </DetailField>
      </>
    ) : (
      <CardEmpty title="暂无付款方式" description="您尚未添加付款方式。" />
    )}
  </BillingSheet>
);

export const DetailsSheet = ({
  overview,
  isOpen,
  onOpenChange,
  canManage,
  onEdit
}: SheetProps & { canManage: boolean; onEdit: () => void }) => {
  const details = overview.billingDetails;
  const addressLines = formatAddressLines(details?.address ?? null);
  const emptyDash = <span className="text-muted">—</span>;

  return (
    <BillingSheet
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title="账单详情"
      description="发票上显示的名称、电子邮件和地址。"
      action={
        canManage && (
          <Button variant="outline" onClick={onEdit}>
            编辑账单详情
          </Button>
        )
      }
    >
      {details ? (
        <>
          <DetailField label="账单名称">{details.name || emptyDash}</DetailField>
          <DetailField label="账单邮箱">{details.email || emptyDash}</DetailField>
          {addressLines.length > 0 && (
            <DetailField label="账单地址">
              {addressLines.map((line) => (
                <div key={line}>{line}</div>
              ))}
            </DetailField>
          )}
          {details.taxIds.length > 0 && (
            <DetailField label="税号">
              {details.taxIds.map((taxId) => (
                <div key={`${taxId.type}-${taxId.value}`}>
                  {taxId.value} <span className="text-muted">({taxTypeLabel(taxId.type)})</span>
                </div>
              ))}
            </DetailField>
          )}
        </>
      ) : (
        <CardEmpty
          title="暂无账单详情"
          description="添加后，您的账单名称、邮箱和地址将显示在此处。"
        />
      )}
    </BillingSheet>
  );
};

export const InvoicesSheet = ({ overview, isOpen, onOpenChange }: SheetProps) => (
  <BillingSheet
    isOpen={isOpen}
    onOpenChange={onOpenChange}
    title="发票"
    description="为此组织开具的所有发票。"
  >
    {overview.invoices.length === 0 ? (
      <CardEmpty
        title="暂无发票"
        description="您的首张账单将在下个账单日之后生成。"
      />
    ) : (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>日期</TableHead>
            <TableHead>金额</TableHead>
            <TableHead>状态</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {overview.invoices.map((inv) => (
            <TableRow key={inv.id}>
              <TableCell>{inv.date}</TableCell>
              <TableCell className="tabular-nums">{fmtMoneyCents(inv.amount)}</TableCell>
              <TableCell>
                {inv.amount < 0 && <Badge variant="neutral">额度</Badge>}
                {inv.amount >= 0 &&
                  (inv.paid ? (
                    <Badge variant="success">已支付</Badge>
                  ) : (
                    <Badge variant="danger">未支付</Badge>
                  ))}
              </TableCell>
              <TableCell className="text-right">
                {inv.pdfUrl ? (
                  <a
                    className="inline-flex items-center gap-1.5 text-xs text-muted hover:underline"
                    href={inv.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <ExternalLink className="size-3.5" />
                    PDF
                  </a>
                ) : (
                  <span className="text-muted">—</span>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    )}
  </BillingSheet>
);
