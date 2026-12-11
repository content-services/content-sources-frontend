import { Alert, AlertActionCloseButton, type AlertProps } from '@patternfly/react-core';
import spacing from '@patternfly/react-styles/css/utilities/Spacing/spacing';
import { useFlag, useVariant } from '@unleash/proxy-client-react';
import { useState } from 'react';
import type { IVariant } from 'unleash-proxy-client';
import { alertConfigs } from './alertConfigs';

type AlertContent = Pick<AlertProps, 'title' | 'children'>;

export type AlertConfig = Partial<AlertContent> &
  Pick<AlertProps, 'variant' | 'component' | 'isInline'> & {
    flag: string;
    dismissLabel?: string;
    getVariantContent?: (
      payload: NonNullable<IVariant['payload']>,
    ) => Partial<AlertContent> | undefined;
  };

function ConfiguredAlert({ config }: { config: AlertConfig }) {
  const { flag, dismissLabel, getVariantContent, ...alertProps } = config;
  const enabled = useFlag(flag);
  const { payload } = useVariant(flag);
  const dismissalKey = `${flag}.dismissed`;
  const [dismissed, setDismissed] = useState(() => {
    try {
      return !!dismissLabel && sessionStorage.getItem(dismissalKey) === 'true';
    } catch {
      return false;
    }
  });

  if (!enabled || dismissed) {
    return null;
  }

  const { title, ...props } = { ...alertProps, ...(payload && getVariantContent?.(payload)) };
  if (!title) {
    return null;
  }

  const dismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem(dismissalKey, 'true');
    } catch {
      // The current banner can still close if browser storage is unavailable.
    }
  };

  return (
    <Alert
      {...props}
      title={title}
      className={`${spacing.mxLg} ${spacing.mbSm}`}
      actionClose={
        dismissLabel && <AlertActionCloseButton aria-label={dismissLabel} onClose={dismiss} />
      }
    />
  );
}

export default function Alerts() {
  return (
    <>
      {alertConfigs.map((config) => (
        <ConfiguredAlert key={config.flag} config={config} />
      ))}
    </>
  );
}
