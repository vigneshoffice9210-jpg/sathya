import Link from "next/link";
import Icon from "@/components/Icon";

export default function ServiceCard({ service, index }) {
  return (
    <Link href={service.href} className="card tilt" style={{ "--i": index }}>
      <div className="card__icon">{String(index + 1).padStart(2, "0")}</div>
      <h3 style={{ fontSize: "1.12rem", marginBottom: 8 }}>{service.title}</h3>
      <p>{service.summary}</p>
      <span className="link-arrow">Learn more <Icon name="arrow" size={16} /></span>
    </Link>
  );
}
