/** Re-mounts on every navigation, giving each page a smooth entrance animation. */
export default function Template({ children }) {
  return <div className="page-transition">{children}</div>;
}
