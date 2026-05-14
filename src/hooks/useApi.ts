import useSWR, { SWRConfiguration } from 'swr';
import { apiClient } from '@/lib/api-client';
import { useAuth } from '@/contexts/AuthContext';

/**
 * Global fetcher function for SWR using our configured apiClient
 * It expects the API to return an object like { success: boolean, data: any }
 * and will extract the data payload if successful.
 */
export const swrFetcher = async (url: string) => {
  try {
    const response = await apiClient.get(url);
    if ((response as any).success) {
      return response; // Return the full response object
    }
    throw new Error('API Request was not successful');
  } catch (error) {
    throw error;
  }
};

/**
 * A custom hook wrapping SWR that automatically uses our apiClient
 * and disables fetching if the user is not authenticated (optional).
 * 
 * @param url The API endpoint (e.g., '/home/dashboard') or null to disable fetching
 * @param options Additional SWR options (fallbackData, config, etc.)
 */
export function useApi<T = any>(
  url: string | null,
  options?: SWRConfiguration
) {
  const { isAuthenticated } = useAuth();

  // If we require authentication but are not authenticated, don't fetch.
  // Set the key to null to pause SWR.
  const shouldFetch = isAuthenticated && url !== null;

  const { data, error, mutate, isValidating, isLoading } = useSWR<T>(
    (shouldFetch ? url : null) as any,
    swrFetcher as any,
    {
      revalidateOnFocus: true,     // Revalidate when user tabs back
      revalidateIfStale: true,     // Revalidate if data is stale
      dedupingInterval: 2000,      // Prevent identical requests within 2 seconds
      errorRetryCount: 3,          // Try 3 times on failure
      ...options,
    }
  );

  return {
    data,
    isLoading: isLoading || (shouldFetch && !data && !error),
    isError: error,
    errorMessage: error?.message,
    mutate,
    isValidating
  };
}
