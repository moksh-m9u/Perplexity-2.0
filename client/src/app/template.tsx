// A template re-mounts on every navigation, so the page animates in each time.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
