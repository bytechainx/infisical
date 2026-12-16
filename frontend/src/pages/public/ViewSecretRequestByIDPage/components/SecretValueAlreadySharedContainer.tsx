import { KeyRoundIcon } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@app/components/v3";

import { BrandingTheme } from "../../ViewSharedSecretByIDPage/ViewSharedSecretByIDPage";

type Props = {
  brandingTheme?: BrandingTheme;
};

export const SecretValueAlreadySharedContainer = ({ brandingTheme }: Props) => {
  const panelStyle = brandingTheme
    ? ({
        backgroundColor: brandingTheme.panelBg,
        color: brandingTheme.textColor,
        borderColor: brandingTheme.panelBorder
      } as React.CSSProperties)
    : undefined;

  return (
    <Alert variant={brandingTheme ? "default" : "info"} style={panelStyle}>
      <KeyRoundIcon style={brandingTheme ? { color: brandingTheme.textMutedColor } : undefined} />
      <AlertTitle style={brandingTheme ? { color: brandingTheme.textColor } : undefined}>
        密钥已共享
      </AlertTitle>
      <AlertDescription style={brandingTheme ? { color: brandingTheme.textMutedColor } : undefined}>
        已为此密钥请求共享了密钥值。
      </AlertDescription>
    </Alert>
  );
};
