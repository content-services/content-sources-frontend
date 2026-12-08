import axios from 'axios';

export interface Feature {
  enabled: boolean;
  accessible: boolean;
}

export interface Features {
  snapshots?: Feature;
  admintasks?: Feature;
  kessel?: Feature;
  extendedreleaserepos?: Feature;
  adminpartnerrepositories?: Feature;
  partnerrepositories?: Feature;
}

/** A feature is usable only when the backend reports it both enabled and accessible. */
export const isFeatureOn = (feature?: Feature): boolean =>
  !!(feature?.enabled && feature?.accessible);

export const getFeatures: () => Promise<Features> = async () => {
  const { data } = await axios.get<Features>('/api/content-sources/v1/features/');
  return data;
};
