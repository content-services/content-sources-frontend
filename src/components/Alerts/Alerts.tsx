import { Alert, type AlertProps } from '@patternfly/react-core';
import spacing from '@patternfly/react-styles/css/utilities/Spacing/spacing';
import { useFlag, useVariant } from '@unleash/proxy-client-react';
import type { IVariant } from 'unleash-proxy-client';
import { alertConfigs } from './alertConfigs';

type AlertContent = Pick<AlertProps, 'title' | 'children'>;

export type AlertConfig = Partial<AlertContent> &
  Pick<AlertProps, 'variant' | 'component' | 'isInline'> & {
    flag: string;
    getVariantContent?: (
      payload: NonNullable<IVariant['payload']>,
    ) => Partial<AlertContent> | undefined;
  };

function ConfiguredAlert({ config }: { config: AlertConfig }) {
  const { flag, getVariantContent, ...alertProps } = config;
  const enabled = useFlag(flag);
  const { payload } = useVariant(flag);

  if (!enabled) {
    return null;
  }

  const { title, ...props } = { ...alertProps, ...(payload && getVariantContent?.(payload)) };
  if (!title) {
    return null;
  }

  return <Alert {...props} title={title} className={`${spacing.mxLg} ${spacing.mbSm}`} />;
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
