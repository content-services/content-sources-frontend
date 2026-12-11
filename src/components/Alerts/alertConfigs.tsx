import type { AlertConfig } from './Alerts';

const serviceUnavailableTitle =
  'The Content Sources service is currently unavailable. Please check back later.';

function parseAlertPayload(value: string): { title?: unknown; body?: unknown } | null {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function renderInlineCode(value: string) {
  return value
    .split(/`([^`\r\n]+)`/g)
    .map((part, index) => (index % 2 === 0 ? part : <code key={index}>{part}</code>));
}

const serviceUnavailableAlert: AlertConfig = {
  flag: 'content-sources.service-unavailable',
  variant: 'danger',
  isInline: true,
  title: serviceUnavailableTitle,
  getVariantContent: ({ value }) => {
    const payload = parseAlertPayload(value);
    const title = typeof payload?.title === 'string' && payload.title.trim();
    const body = typeof payload?.body === 'string' && payload.body.trim();

    return {
      title: title || serviceUnavailableTitle,
      children: body && (
        <>
          {body}
          <br />
          We&apos;ve identified the issue and are working on a fix.
        </>
      ),
    };
  },
};

const infoAlert: AlertConfig = {
  flag: 'content-sources.alert-info',
  component: 'h2',
  variant: 'info',
  isInline: true,
  dismissLabel: 'Dismiss informational alert',
  getVariantContent: ({ type, value }) => {
    if (type !== 'json') {
      return undefined;
    }

    const { title, body } = parseAlertPayload(value) ?? {};
    if (typeof title !== 'string' || !title.trim() || typeof body !== 'string' || !body.trim()) {
      return undefined;
    }

    return {
      title: renderInlineCode(title),
      children: <p>{renderInlineCode(body)}</p>,
    };
  },
};

export const alertConfigs = [infoAlert, serviceUnavailableAlert];
