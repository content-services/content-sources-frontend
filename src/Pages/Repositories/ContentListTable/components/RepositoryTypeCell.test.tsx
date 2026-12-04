import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import RepositoryTypeCell from './RepositoryTypeCell';
import { ContentOrigin } from 'services/Content/ContentApi';

it('renders the Red Hat label for Red Hat repositories', () => {
  render(
    <RepositoryTypeCell
      origin={ContentOrigin.REDHAT}
      partner={false}
      partnerReposOn={false}
      isPartnerAdmin={false}
    />,
  );
  expect(screen.getByText('Red Hat')).toBeInTheDocument();
});

it('renders the Remote label for external repositories', () => {
  render(
    <RepositoryTypeCell
      origin={ContentOrigin.EXTERNAL}
      partner={false}
      partnerReposOn={false}
      isPartnerAdmin={false}
    />,
  );
  expect(screen.getByText('Remote')).toBeInTheDocument();
});

it('renders the Community label for community repositories when partner repos are off', async () => {
  render(
    <RepositoryTypeCell
      origin={ContentOrigin.COMMUNITY}
      partner={true}
      partnerReposOn={false}
      isPartnerAdmin={false}
    />,
  );

  expect(screen.getByText('Community')).toBeInTheDocument();
  expect(screen.queryByText('Partner')).not.toBeInTheDocument();
  await userEvent.hover(screen.getByText('Community'));
  await waitFor(() =>
    expect(
      screen.getByText('This EPEL repository is shared across organizations.'),
    ).toBeInTheDocument(),
  );
});

it('renders the Partner label for community repositories when partner repos are on', () => {
  render(
    <RepositoryTypeCell
      origin={ContentOrigin.COMMUNITY}
      partner={true}
      partnerReposOn={true}
      isPartnerAdmin={false}
    />,
  );

  expect(screen.getByText('Partner')).toBeInTheDocument();
  expect(screen.queryByText('Community')).not.toBeInTheDocument();
});

it('shows the upload tooltip for non-partner upload repositories', async () => {
  render(
    <RepositoryTypeCell
      origin={ContentOrigin.UPLOAD}
      partner={false}
      partnerReposOn={true}
      isPartnerAdmin={false}
    />,
  );

  await userEvent.hover(screen.getByText('Upload'));
  await waitFor(() =>
    expect(screen.getByText('New content uploads trigger a snapshot.')).toBeInTheDocument(),
  );
});

it('renders nothing for an unknown origin', () => {
  const { container } = render(
    <RepositoryTypeCell
      origin={undefined}
      partner={false}
      partnerReposOn={false}
      isPartnerAdmin={false}
    />,
  );
  expect(container).toBeEmptyDOMElement();
});
