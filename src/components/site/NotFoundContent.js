import Link from "next/link";



export default function NotFoundContent() {
  return (
    <section className="not-found">
      <div className="container">
        <h1>404</h1>
        <h2>We couldn&apos;t find that page</h2>
        <p>The page may have moved. Try one of these instead:</p>
        <div style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap", marginTop: 20 }}>
          <Link href="/" className="btn btn--primary">Go to Home</Link>
          <Link href="/services" className="btn btn--ghost">View Services</Link>
          <Link href="/contact" className="btn btn--ghost">Contact Us</Link>
        </div>
      </div>
    </section>
  );
}
