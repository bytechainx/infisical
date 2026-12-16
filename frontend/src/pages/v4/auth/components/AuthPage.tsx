import { type ReactNode, useRef } from "react";
import { Button } from "@infisical/cipher/ui/button";
import { Heading, Text } from "@infisical/cipher/ui/text";
import { Link } from "@tanstack/react-router";

import { PageTitle } from "@app/components/PageTitle";

import { v4Path } from "../../links";
import { AuthCellField } from "./AuthCellField";

import styles from "../auth.module.css";

type Props = {
  pageTitle: string;
  title: ReactNode;
  description?: ReactNode;
  titleAction?: ReactNode;
  progress?: ReactNode;
  footer?: ReactNode;
  bottom?: ReactNode;
  variant?: "split" | "focused";
  wide?: boolean;
  decal?: ReactNode;
  children: ReactNode;
};

export const AuthPage = ({
  pageTitle,
  title,
  description,
  titleAction,
  progress,
  footer,
  bottom,
  variant = "split",
  wide,
  decal,
  children
}: Props) => {
  const copyRef = useRef<HTMLDivElement>(null);
  return (
    <div className={styles.page} data-variant={variant}>
      {decal}
      <PageTitle title={pageTitle} />
      <section className={styles.formColumn}>
        <header className={styles.bar}>
          <Link to={v4Path("/login")} className={styles.brand} aria-label="Infisical">
            <span aria-hidden className={styles.mark} />
          </Link>
        </header>
        <main className={styles.main}>
          <div className={styles.column} data-width={wide ? "wide" : undefined}>
            {progress}
            <div className={styles.introRow}>
              <div className={styles.intro}>
                <Heading level={1} size="page">
                  {title}
                </Heading>
                {description && <Text muted>{description}</Text>}
              </div>
              {titleAction}
            </div>
            {children}
            {footer && <div className={styles.footer}>{footer}</div>}
          </div>
        </main>
        {bottom && <div className={styles.bottom}>{bottom}</div>}
      </section>
      {variant === "split" && (
        <aside className={styles.aside}>
          <AuthCellField copyRef={copyRef} />
          <div className={styles.asideBar}>
            <Button asChild variant="outline" size="sm" icon="file">
              {/* v4-check-ignore hand-built-docs-link -- the auth aside links the docs home as site navigation */}
              <a href="https://infisical.com/docs" target="_blank" rel="noopener noreferrer">
                文档
              </a>
            </Button>
          </div>
          <div className={styles.pitch}>
            <div ref={copyRef} className={styles.pitchCopy}>
              <span className={styles.eyebrow}>40 万+ 开发者的信赖之选</span>
              <h2 className={styles.headline}>
                <span>
                  安全 <mark className={styles.highlight}>基础设施</mark>
                </span>
                <span>面向开发者和 Agent</span>
              </h2>
              <Text muted>集中审计应用与智能体使用的所有凭据。</Text>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
};
