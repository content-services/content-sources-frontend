import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RepositoryLayout from './RepositoryLayout';
import { useAppContext } from 'middleware/AppContext';
import { useFlag, useVariant } from '@unleash/proxy-client-react';

jest.mock('middleware/AppContext', () => ({
  useAppContext: jest.fn(),
}));

jest.mock('@unleash/proxy-client-react', () => ({
  useFlag: jest.fn(),
  useVariant: jest.fn(),
}));

jest.mock('components/Header/Header', () => {
  function MockHeader() {
    return <div>header</div>;
  }
  return MockHeader;
});

jest.mock('components/QuickStart/RepositoryQuickStart', () => {
  function MockQuickStart() {
    return <div>quickstart</div>;
  }
  return MockQuickStart;
});

const setupContext = (features: Record<string, unknown>) => {
  (useAppContext as jest.Mock).mockReturnValue({ features });
};

function renderRepositoryLayout(path = '/repositories') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <RepositoryLayout />
    </MemoryRouter>,
  );
}

const infoAlertFlag = 'content-sources.alert-info';
const serviceUnavailableFlag = 'content-sources.service-unavailable';

beforeEach(() => {
  jest.mocked(useFlag).mockReturnValue(false);
  jest.mocked(useVariant).mockReturnValue({});
});

describe('RepositoryLayout tabs', () => {
  it('hides tabs when only the default tab is available', () => {
    setupContext({
      admintasks: { enabled: false, accessible: false },
    });

    renderRepositoryLayout();

    expect(screen.queryByRole('link', { name: 'Your repositories' })).not.toBeInTheDocument();
  });

  it('shows admin tabs when the admin tasks feature is enabled and accessible', () => {
    setupContext({
      admintasks: { enabled: true, accessible: true },
    });

    renderRepositoryLayout('/repositories/admin-tasks');

    expect(screen.getByRole('link', { name: 'Admin tasks' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Admin features' })).toBeInTheDocument();
  });
});

describe('RepositoryLayout alerts', () => {
  beforeEach(() => {
    setupContext({});
    jest.mocked(useVariant).mockImplementation((flag) =>
      flag === infoAlertFlag
        ? {
            payload: {
              type: 'json',
              value: JSON.stringify({
                title: 'RPM downloads are moving to `packages.redhat.com`',
                body: 'Update your `.repo` file.',
              }),
            },
          }
        : {},
    );
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('hides both alerts when their flags are disabled', () => {
    renderRepositoryLayout();

    expect(
      screen.queryByRole('heading', { name: /RPM downloads are moving/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', {
        name: /The Content Sources service is currently unavailable/,
      }),
    ).not.toBeInTheDocument();
  });

  it('shows the customized outage alert when only the outage flag is enabled', () => {
    jest.mocked(useFlag).mockImplementation((flag) => flag === serviceUnavailableFlag);
    jest.mocked(useVariant).mockReturnValue({
      payload: {
        type: 'json',
        value: JSON.stringify({
          title: 'Service outage',
          body: 'Snapshots are temporarily unavailable.',
        }),
      },
    });
    renderRepositoryLayout();

    expect(screen.getByRole('heading', { name: /Service outage/ })).toBeInTheDocument();
    expect(screen.getByText(/Snapshots are temporarily unavailable/)).toBeInTheDocument();
    expect(screen.getByText(/identified the issue and are working on a fix/)).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /RPM downloads are moving/ }),
    ).not.toBeInTheDocument();
  });

  it('uses the default outage title and omits the body when the custom copy is blank', () => {
    jest.mocked(useFlag).mockImplementation((flag) => flag === serviceUnavailableFlag);
    jest.mocked(useVariant).mockReturnValue({
      payload: {
        type: 'json',
        value: JSON.stringify({ title: ' ', body: ' ' }),
      },
    });

    renderRepositoryLayout();

    expect(
      screen.getByRole('heading', { name: /The Content Sources service is currently unavailable/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/identified the issue and are working on a fix/),
    ).not.toBeInTheDocument();
  });

  it.each([false, true])(
    'shows the RPM download notice (service outage enabled: %s)',
    (outageEnabled) => {
      jest
        .mocked(useFlag)
        .mockImplementation(
          (flag) => flag === infoAlertFlag || (outageEnabled && flag === serviceUnavailableFlag),
        );

      renderRepositoryLayout();

      expect(screen.getByRole('heading', { name: /RPM downloads are moving/ })).toBeInTheDocument();
      expect(screen.getByText('packages.redhat.com', { selector: 'code' })).toBeInTheDocument();
      expect(screen.getByText('.repo', { selector: 'code' })).toBeInTheDocument();
      expect(
        screen.queryAllByRole('heading', {
          name: /The Content Sources service is currently unavailable/,
        }),
      ).toHaveLength(outageEnabled ? 1 : 0);
    },
  );

  it('dismisses the info alert for the tab session and keeps the outage alert visible', async () => {
    jest
      .mocked(useFlag)
      .mockImplementation((flag) => [infoAlertFlag, serviceUnavailableFlag].includes(flag));
    const user = userEvent.setup();
    const { unmount } = renderRepositoryLayout();

    expect(screen.getByRole('heading', { name: /RPM downloads are moving/ })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /The Content Sources service is currently unavailable/ }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Dismiss informational alert' }));

    expect(
      screen.queryByRole('heading', { name: /RPM downloads are moving/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /The Content Sources service is currently unavailable/ }),
    ).toBeInTheDocument();

    unmount();
    renderRepositoryLayout();

    expect(
      screen.queryByRole('heading', { name: /RPM downloads are moving/ }),
    ).not.toBeInTheDocument();
  });

  it.each([
    { name: 'missing', payload: undefined },
    { name: 'malformed JSON', payload: { type: 'json', value: '{' } },
    { name: 'empty body', payload: { type: 'json', value: '{"title":"Notice","body":" "}' } },
    {
      name: 'string payload containing JSON',
      payload: { type: 'string', value: '{"title":"Notice","body":"Contents"}' },
    },
  ])('omits the info alert when its payload is unusable ($name)', ({ payload }) => {
    jest.mocked(useFlag).mockImplementation((flag) => flag === infoAlertFlag);
    jest.mocked(useVariant).mockReturnValue({ payload });
    renderRepositoryLayout();

    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
  });
});
