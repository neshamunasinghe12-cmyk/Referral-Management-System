import { useMemo } from 'react';
import useSWR from 'swr';
import { openmrsFetch, restBaseUrl } from '@openmrs/esm-framework';

export interface ReferralProvider {
  uuid: string;
  display: string;
  person?: { display: string };
}

export interface ReferralLocation {
  uuid: string;
  display: string;
  name?: string;
  parentLocation?: { uuid: string } | null;
}

interface ProviderResponse {
  results: Array<ReferralProvider>;
}

interface LocationResponse {
  results: Array<ReferralLocation>;
}

const EXCLUDED_LOCATIONS = new Set(['Unknown Location', 'Main Pharmacy', 'Main Store']);

/**
 * Loads doctors filtered by selected receiving department/location UUID via referrals module SearchHandler.
 */
export function useReferralProviders(locationUuid?: string) {
  const params = new URLSearchParams({
    doctorsOnly: 'true',
    v: 'custom:(uuid,display,person:(display))',
    limit: '100',
  });
  if (locationUuid) {
    params.set('location', locationUuid);
  }
  const url = `${restBaseUrl}/provider?${params.toString()}`;
  const { data, error, isLoading } = useSWR<{ data: ProviderResponse }>(url, openmrsFetch);

  const providers = useMemo(
    () => (data?.data?.results ?? []).filter((p) => !!(p.person?.display || p.display)),
    [data],
  );

  return { providers, error, isLoading };
}

/**
 * Filters raw OpenMRS locations down to internal departments/clinics/wards,
 * excluding root/parent facility containers and non-clinical stores.
 */
export function filterDepartmentLocations(rawLocations: Array<ReferralLocation>): Array<ReferralLocation> {
  const parentLocationUuids = new Set(
    rawLocations.map((loc) => loc.parentLocation?.uuid).filter((uuid): uuid is string => Boolean(uuid)),
  );

  const clinics = rawLocations.filter((loc) => {
    const name = loc.name || loc.display || '';
    return (
      Boolean(name) &&
      !parentLocationUuids.has(loc.uuid) &&
      !EXCLUDED_LOCATIONS.has(name) &&
      !/^Site \d+$/i.test(name)
    );
  });

  const source =
    clinics.length > 0
      ? clinics
      : rawLocations.filter((l) => (l.name || l.display) !== 'Unknown Location' && !parentLocationUuids.has(l.uuid));

  return [...source].sort((a, b) => (a.name || a.display).localeCompare(b.name || b.display));
}

/**
 * Loads active clinic/department locations from OpenMRS.
 */
export function useReferralLocations() {
  const url = `${restBaseUrl}/location?v=custom:(uuid,display,name,parentLocation:(uuid))&limit=100`;
  const { data, error, isLoading } = useSWR<{ data: LocationResponse }>(url, openmrsFetch);

  const locations = useMemo(() => filterDepartmentLocations(data?.data?.results ?? []), [data]);

  return { locations, error, isLoading };
}

export function getProviderLabel(provider: ReferralProvider): string {
  return provider.person?.display || provider.display;
}

export function getLocationLabel(location: ReferralLocation): string {
  return location.name || location.display;
}
