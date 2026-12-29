import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  CustomerAddress,
  PreviewOrder,
  StylePreferences,
  UserProfile,
  WishlistEntry,
} from '../types';
import {
  auth,
  googleProvider,
  mapAuthErrorMessage,
  testConnection,
} from '../lib/firebase';
import {
  addWishlistEntry,
  cancelCustomerOrder,
  createCustomerOrder,
  ensureCustomerProfile,
  fetchCustomerAddresses,
  fetchCustomerOrders,
  fetchCustomerWishlist,
  removeCustomerAddress,
  removeWishlistEntry,
  saveCustomerAddress,
  saveCustomerProfile,
  saveCustomerStylePreferences,
  setDefaultCustomerAddress,
} from '../lib/customerStore';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  addresses: CustomerAddress[];
  wishlistEntries: WishlistEntry[];
  orders: PreviewOrder[];
  dataLoading: boolean;
  dataError: string | null;
  isVerified: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<{ verificationSent: boolean }>;
  requestPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<void>;
  signOutUser: () => Promise<void>;
  reloadCustomerData: () => Promise<void>;
  updateProfileData: (patch: {
    fullName: string;
    email: string;
    phone?: string;
  }) => Promise<UserProfile>;
  updateStylePreferences: (prefs: StylePreferences) => Promise<StylePreferences>;
  saveAddress: (
    address: Omit<CustomerAddress, 'id' | 'userId'>,
    existingId?: string
  ) => Promise<CustomerAddress[]>;
  deleteAddress: (addressId: string) => Promise<CustomerAddress[]>;
  markDefaultAddress: (addressId: string) => Promise<CustomerAddress[]>;
  syncAddWishlist: (productId: string, colorId?: string) => Promise<void>;
  syncRemoveWishlist: (productId: string) => Promise<void>;
  persistOrder: (order: PreviewOrder) => Promise<PreviewOrder>;
  cancelOrder: (orderRef: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [wishlistEntries, setWishlistEntries] = useState<WishlistEntry[]>([]);
  const [orders, setOrders] = useState<PreviewOrder[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  useEffect(() => {
    void testConnection();
  }, []);

  const loadCustomerData = useCallback(async (activeUser: User) => {
    setDataLoading(true);
    setDataError(null);
    try {
      let loadedProfile: UserProfile | null = null;
      if (activeUser.emailVerified) {
        loadedProfile = await ensureCustomerProfile(activeUser.uid, {
          fullName: activeUser.displayName ?? activeUser.email?.split('@')[0] ?? 'VANTA Client',
          email: activeUser.email ?? '',
        });
      }
      const [loadedAddresses, loadedWishlist, loadedOrders] = await Promise.all([
        fetchCustomerAddresses(activeUser.uid).catch(() => [] as CustomerAddress[]),
        fetchCustomerWishlist(activeUser.uid).catch(() => [] as WishlistEntry[]),
        fetchCustomerOrders(activeUser.uid).catch(() => [] as PreviewOrder[]),
      ]);
      setProfile(
        loadedProfile ?? {
          uid: activeUser.uid,
          fullName: activeUser.displayName ?? 'VANTA Client',
          email: activeUser.email ?? '',
          phone: '',
        }
      );
      setAddresses(loadedAddresses);
      setWishlistEntries(loadedWishlist);
      setOrders(loadedOrders);
    } catch (err) {
      setDataError(
        err instanceof Error
          ? err.message
          : 'Unable to load your account details right now.'
      );
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void loadCustomerData(nextUser);
      } else {
        setProfile(null);
        setAddresses([]);
        setWishlistEntries([]);
        setOrders([]);
        setDataError(null);
      }
    });
    return unsubscribe;
  }, [loadCustomerData]);

  const requireVerifiedUser = useCallback((): User => {
    const current = auth.currentUser;
    if (!current) {
      throw new Error('Please sign in to manage your account.');
    }
    if (!current.emailVerified) {
      throw new Error(
        'Please verify your email address before saving changes to your account.'
      );
    }
    return current;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      throw new Error(mapAuthErrorMessage(error));
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (error) {
      throw new Error(mapAuthErrorMessage(error));
    }
  }, []);

  const registerWithEmail = useCallback(
    async (fullName: string, email: string, password: string) => {
      try {
        const credential = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        await updateProfile(credential.user, { displayName: fullName.trim() });
        let verificationSent = false;
        try {
          await sendEmailVerification(credential.user);
          verificationSent = true;
        } catch {
          verificationSent = false;
        }
        return { verificationSent };
      } catch (error) {
        throw new Error(mapAuthErrorMessage(error));
      }
    },
    []
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (error) {
      throw new Error(mapAuthErrorMessage(error));
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) throw new Error('Please sign in first.');
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (error) {
      throw new Error(mapAuthErrorMessage(error));
    }
  }, []);

  const refreshAuthUser = useCallback(async () => {
    if (!auth.currentUser) return;
    await reload(auth.currentUser);
    await auth.currentUser.getIdToken(true);
    setUser(auth.currentUser);
    await loadCustomerData(auth.currentUser);
  }, [loadCustomerData]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const reloadCustomerData = useCallback(async () => {
    if (!auth.currentUser) return;
    await loadCustomerData(auth.currentUser);
  }, [loadCustomerData]);

  const updateProfileData = useCallback(
    async (patch: { fullName: string; email: string; phone?: string }) => {
      const current = requireVerifiedUser();
      const updated = await saveCustomerProfile(current.uid, {
        ...patch,
        defaultAddressId: profile?.defaultAddressId,
      });
      const merged: UserProfile = {
        ...updated,
        stylePreferences: profile?.stylePreferences,
      };
      setProfile(merged);
      return merged;
    },
    [profile?.defaultAddressId, profile?.stylePreferences, requireVerifiedUser]
  );

  const updateStylePreferences = useCallback(
    async (prefs: StylePreferences) => {
      const current = requireVerifiedUser();
      const saved = await saveCustomerStylePreferences(current.uid, prefs);
      setProfile((prev) =>
        prev ? { ...prev, stylePreferences: saved } : prev
      );
      return saved;
    },
    [requireVerifiedUser]
  );

  const saveAddress = useCallback(
    async (address: Omit<CustomerAddress, 'id' | 'userId'>, existingId?: string) => {
      const current = requireVerifiedUser();
      const next = await saveCustomerAddress(
        current.uid,
        address,
        existingId,
        addresses
      );
      setAddresses(next);
      return next;
    },
    [addresses, requireVerifiedUser]
  );

  const deleteAddress = useCallback(
    async (addressId: string) => {
      const current = requireVerifiedUser();
      const next = await removeCustomerAddress(current.uid, addressId, addresses);
      setAddresses(next);
      return next;
    },
    [addresses, requireVerifiedUser]
  );

  const markDefaultAddress = useCallback(
    async (addressId: string) => {
      const current = requireVerifiedUser();
      const next = await setDefaultCustomerAddress(
        current.uid,
        addressId,
        addresses
      );
      setAddresses(next);
      return next;
    },
    [addresses, requireVerifiedUser]
  );

  const syncAddWishlist = useCallback(
    async (productId: string, colorId?: string) => {
      const current = requireVerifiedUser();
      await addWishlistEntry(current.uid, productId, colorId);
      setWishlistEntries((prev) =>
        prev.some((e) => e.productId === productId)
          ? prev
          : [{ productId, userId: current.uid, colorId }, ...prev]
      );
    },
    [requireVerifiedUser]
  );

  const syncRemoveWishlist = useCallback(
    async (productId: string) => {
      const current = requireVerifiedUser();
      await removeWishlistEntry(current.uid, productId);
      setWishlistEntries((prev) => prev.filter((e) => e.productId !== productId));
    },
    [requireVerifiedUser]
  );

  const persistOrder = useCallback(
    async (order: PreviewOrder) => {
      const current = requireVerifiedUser();
      const saved = await createCustomerOrder(current.uid, order);
      setOrders((prev) => [saved, ...prev]);
      return saved;
    },
    [requireVerifiedUser]
  );

  const cancelOrder = useCallback(
    async (orderRef: string) => {
      const current = requireVerifiedUser();
      await cancelCustomerOrder(current.uid, orderRef);
      setOrders((prev) =>
        prev.map((o) =>
          o.orderRef === orderRef
            ? { ...o, orderStatus: 'cancelled', status: 'Cancelled' }
            : o
        )
      );
    },
    [requireVerifiedUser]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      authReady,
      user,
      profile,
      addresses,
      wishlistEntries,
      orders,
      dataLoading,
      dataError,
      isVerified: Boolean(user?.emailVerified),
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      requestPasswordReset,
      resendVerificationEmail,
      refreshAuthUser,
      signOutUser,
      reloadCustomerData,
      updateProfileData,
      updateStylePreferences,
      saveAddress,
      deleteAddress,
      markDefaultAddress,
      syncAddWishlist,
      syncRemoveWishlist,
      persistOrder,
      cancelOrder,
    }),
    [
      authReady,
      user,
      profile,
      addresses,
      wishlistEntries,
      orders,
      dataLoading,
      dataError,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      requestPasswordReset,
      resendVerificationEmail,
      refreshAuthUser,
      signOutUser,
      reloadCustomerData,
      updateProfileData,
      updateStylePreferences,
      saveAddress,
      deleteAddress,
      markDefaultAddress,
      syncAddWishlist,
      syncRemoveWishlist,
      persistOrder,
      cancelOrder,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
