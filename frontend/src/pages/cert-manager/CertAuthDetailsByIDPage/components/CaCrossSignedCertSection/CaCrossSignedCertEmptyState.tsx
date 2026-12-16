import { FileSignatureIcon, UploadIcon } from "lucide-react";

import {
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  Tooltip,
  TooltipContent,
  TooltipTrigger
} from "@app/components/v3";

import { GENERATE_CSR_DENIED_TEXT, TCrossSignedCertPopUp } from "./crossSignedCertUtils";

type Props = {
  canGenerateCsr: boolean;
  canManageCrossSignedCert: boolean;
  onOpen: (popUp: TCrossSignedCertPopUp) => void;
};

export const CaCrossSignedCertEmptyState = ({
  canGenerateCsr,
  canManageCrossSignedCert,
  onOpen
}: Props) => {
  const actions = [
    {
      popUp: "generateCrossSignCsr",
      variant: "outline",
      Icon: FileSignatureIcon,
      label: "生成 CSR",
      isAllowed: canGenerateCsr,
      deniedText: GENERATE_CSR_DENIED_TEXT
    },
    {
      popUp: "importCrossSignedCert",
      variant: "project",
      Icon: UploadIcon,
      label: "导入证书",
      isAllowed: canManageCrossSignedCert,
      deniedText: "You don't have permission to import certificates for this CA"
    }
  ] as const;

  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyDescription>
          让您的旧 CA 签名此 CA 证书的副本，以便仅信任旧 CA 的客户端接受其证书。
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <div className="flex items-center gap-2">
          {actions.map((action) => (
            <Tooltip key={action.popUp}>
              <TooltipTrigger asChild>
                <span>
                  <Button
                    variant={action.variant}
                    size="sm"
                    isDisabled={!action.isAllowed}
                    onClick={() => onOpen(action.popUp)}
                  >
                    <action.Icon />
                    {action.label}
                  </Button>
                </span>
              </TooltipTrigger>
              {!action.isAllowed && <TooltipContent>{action.deniedText}</TooltipContent>}
            </Tooltip>
          ))}
        </div>
      </EmptyContent>
    </Empty>
  );
};
