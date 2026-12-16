import { TriangleAlertIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@app/components/v3";

import { BrandingTheme } from "../ViewSharedSecretByIDPage";

type Props = {
  brandingTheme?: BrandingTheme;
  error?: string;
};

export const SecretErrorContainer = ({ error, brandingTheme }: Props) => {
  const panelStyle = brandingTheme
    ? {
        backgroundColor: brandingTheme.panelBg,
        borderColor: brandingTheme.panelBorder,
        color: brandingTheme.textColor
      }
    : undefined;

  return (
    <Alert variant={brandingTheme ? "default" : "danger"} style={panelStyle}>
      <TriangleAlertIcon
        style={brandingTheme ? { color: brandingTheme.textMutedColor } : undefined}
      />
      <AlertTitle style={brandingTheme ? { color: brandingTheme.textColor } : undefined}>
        无法查看共享密钥
      </AlertTitle>
      <AlertDescription
        className="break-words"
        style={brandingTheme ? { color: brandingTheme.textMutedColor } : undefined}
      >
        {error || "您查找的密钥不存在或已过期"}
      </AlertDescription>
    </Alert>
  );
};
