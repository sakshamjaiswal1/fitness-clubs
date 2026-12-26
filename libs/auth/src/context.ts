import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'

export type Access = {
  session: Session | null
  owner: boolean
  loading: boolean
  denied: boolean
  pending: boolean
  org: string
}

export const emptyAccess: Access = {
  session: null,
  owner: false,
  loading: false,
  pending: false,
  denied: false,
  org: '',
}

export const AuthContext = createContext<Access>(emptyAccess)

export const useAuth = () => useContext(AuthContext)
