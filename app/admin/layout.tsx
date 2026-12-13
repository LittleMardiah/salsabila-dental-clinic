export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-shell min-h-[100dvh] w-full max-w-full overflow-x-clip font-sans-clean selection:bg-[#D08080]/25">
      {children}
    </div>
  )
}
