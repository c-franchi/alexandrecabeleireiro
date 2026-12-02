import type { Provider } from "@supabase/supabase-js";
import { supabase } from "../supabase/client";

export type OAuthProvider = Provider;

type SignInOptions = {
  redirect_uri?: string;
  extraParams?: Record<string, string>;
};

export const lovable = {
  auth: {
    signInWithOAuth: async (provider: OAuthProvider, opts?: SignInOptions) => {
      const redirectTo =
        opts?.redirect_uri ??
        (typeof window !== "undefined" ? `${window.location.origin}/auth` : undefined);

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          queryParams: opts?.extraParams,
        },
      });

      if (error) {
        return { error, redirected: false as const };
      }

      return { redirected: Boolean(data?.url), url: data?.url };
    },
  },
};
