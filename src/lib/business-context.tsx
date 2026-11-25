
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth-context';

const ACTIVE_BUSINESS_KEY = '@inventory/active-business-id';

export type Business = {
  id: string;
  name: string;
  description: string | null;
  base_currency: string;
  role: 'owner' | 'manager' | 'staff';
};

type BusinessContextType = {
  businesses: Business[];
  activeBusiness: Business | null;
  activeBusinessId: string | null;
  role: Business['role'] | null;
  loading: boolean;
  refreshBusinesses: (preferredBusinessId?: string) => Promise<void>;
  switchBusiness: (businessId: string) => Promise<void>;
};

const BusinessContext = createContext<BusinessContextType | undefined>(
  undefined
);

export function BusinessProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();

  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [activeBusinessId, setActiveBusinessId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshBusinesses = useCallback(
    async (preferredBusinessId?: string) => {
      if (!user) {
        setBusinesses([]);
        setActiveBusinessId(null);
        setLoading(false);
        await AsyncStorage.removeItem(ACTIVE_BUSINESS_KEY);
        return;
      }

      setLoading(true);

      try {
        const { data: memberships, error: membershipError } = await supabase
          .from('business_members')
          .select('business_id, role')
          .eq('user_id', user.id)

        if (membershipError) throw membershipError;

        if (!memberships?.length) {
          setBusinesses([]);
          setActiveBusinessId(null);
          await AsyncStorage.removeItem(ACTIVE_BUSINESS_KEY);
          return;
        }

        const businessIds = memberships.map((item) => item.business_id);

        const { data: businessData, error: businessError } = await supabase
          .from('businesses')
          .select('id, name, description, base_currency')
          .in('id', businessIds)
          .order('created_at', { ascending: true });

        if (businessError) throw businessError;

        const formattedBusinesses: Business[] = (businessData ?? []).map(
          (business) => {
            const membership = memberships.find(
              (item) => item.business_id === business.id
            );

            return {
              ...business,
              role: (membership?.role ?? 'staff') as Business['role'],
            };
          }
        );

        setBusinesses(formattedBusinesses);

        const savedBusinessId = await AsyncStorage.getItem(
          ACTIVE_BUSINESS_KEY
        );

        const preferredBusiness = formattedBusinesses.find(
          (business) => business.id === preferredBusinessId
        );

        const savedBusiness = formattedBusinesses.find(
          (business) => business.id === savedBusinessId
        );

        const nextBusinessId =
          preferredBusiness?.id ??
          savedBusiness?.id ??
          formattedBusinesses[0]?.id ??
          null;

        setActiveBusinessId(nextBusinessId);

        if (nextBusinessId) {
          await AsyncStorage.setItem(ACTIVE_BUSINESS_KEY, nextBusinessId);
        } else {
          await AsyncStorage.removeItem(ACTIVE_BUSINESS_KEY);
        }
      } catch (error) {
        console.error('Unable to load businesses:', error);
        throw error;
      } finally {
        setLoading(false);
      }
    },
    [user?.id]
  );

  useEffect(() => {
    if (!authLoading) {
      refreshBusinesses().catch((error) => {
        console.error('Business initialization failed:', error);
      });
    }
  }, [authLoading, refreshBusinesses]);

  const switchBusiness = useCallback(
    async (businessId: string) => {
      const businessExists = businesses.some(
        (business) => business.id === businessId
      );

      if (!businessExists) {
        throw new Error('You do not have access to this business.');
      }

      await AsyncStorage.setItem(ACTIVE_BUSINESS_KEY, businessId);
      setActiveBusinessId(businessId);
    },
    [businesses]
  );

  const activeBusiness =
    businesses.find((business) => business.id === activeBusinessId) ?? null;

  return (
    <BusinessContext.Provider
      value={{
        businesses,
        activeBusiness,
        activeBusinessId,
        role: activeBusiness?.role ?? null,
        loading: authLoading || loading,
        refreshBusinesses,
        switchBusiness,
      }}
    >
      {children}
    </BusinessContext.Provider>
  );
}

export function useBusiness() {
  const context = useContext(BusinessContext);

  if (!context) {
    throw new Error('useBusiness must be used inside BusinessProvider');
  }

  return context;
}
