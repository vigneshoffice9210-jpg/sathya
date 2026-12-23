import Link from "next/link";
import Icon from "@/components/Icon";
import { fmtDate } from "@backend/lib/format";
import { readingMinutes } from "@backend/lib/richtext";

/** Blog post preview used on the blog page, home page and related posts. */
export default function PostCard({ post, index = 0, eager = false }) {
  return (
    <article className="post-card reveal" data-delay={index * 80}>
      <Link href={post.href} className="post-card__img" tabIndex={-1} aria-hidden="true">
        {post.cover_image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.cover_image} alt="" loading={eager ? "eager" : "lazy"} />
        )}
        <span className="post-card__cat">{post.category}</span>
      </Link>
      <div className="post-card__body">
        <p className="post-card__meta">
          <time dateTime={new Date(post.published_at).toISOString()}>{fmtDate(post.published_at)}</time>
          <span aria-hidden="true">·</span>
          <span>{post.minutes ?? readingMinutes(post.content)} min read</span>
        </p>
        <h3><Link href={post.href}>{post.title}</Link></h3>
        <p>{post.excerpt}</p>
        <Link href={post.href} className="link-arrow">Read article <Icon name="arrow" size={16} /><span className="sr-only">: {post.title}</span></Link>
      </div>
    </article>
  );
}
