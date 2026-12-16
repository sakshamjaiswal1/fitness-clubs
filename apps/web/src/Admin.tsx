import { Toaster } from 'sonner'
import AdminRoutes from './AdminRoutes'
import { AuthProvider } from '@clubs/auth/src/access'

export default function Admin() {
  return (
    <>
      <AuthProvider>
        <AdminRoutes />
      </AuthProvider>
      <Toaster
        theme="dark"
        position="top-center"
        offset={14}
        toastOptions={{
          style: {
            background: 'var(--color-steel)',
            border: '1px solid var(--color-line)',
            color: 'var(--color-copy)',
            borderRadius: 14,
            fontFamily: 'Inter Variable',
          },
        }}
      />
    </>
  )
}
