'use client';
import { cloneElement, isValidElement, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

const textProps = ['aria-label', 'aria-description', 'placeholder', 'title', 'alt'] as const;

function translateNode(node: ReactNode, t: (key: string) => unknown, exists: (key: string) => boolean): ReactNode {
  if (typeof node === 'string') {
    const trimmed = node.trim();
    if (!trimmed || !exists(trimmed)) return node;
    return node.replace(trimmed, String(t(trimmed)));
  }
  if (Array.isArray(node)) return node.map((child) => translateNode(child, t, exists));
  if (!isValidElement<{ children?: ReactNode } & Record<string, unknown>>(node)) return node;
  const props: Record<string, unknown> = {};
  for (const prop of textProps) {
    const value = node.props[prop];
    if (typeof value === 'string' && exists(value)) props[prop] = String(t(value));
  }
  const children = node.props.children;
  if (children !== undefined) props.children = translateNode(children, t, exists);
  return cloneElement(node, props);
}

export function TranslationBoundary({ children }: { children: ReactNode }) {
  const { t, i18n } = useTranslation();
  return <>{translateNode(children, t, (key) => i18n.exists(key))}</>;
}
