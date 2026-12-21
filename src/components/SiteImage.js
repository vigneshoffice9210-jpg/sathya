import Image from "next/image";

/**
 * next/image that also accepts images uploaded in the admin panel (/media/…) or hosted on any https site.
 * Only images.unsplash.com goes through the optimiser (it is the only remote host allowed in next.config.mjs);
 * everything else is served as-is.
 */
export default function SiteImage({ src, ...props }) {
  const optimise = typeof src === "string" && src.startsWith("https://images.unsplash.com/");
  return <Image src={src} unoptimized={!optimise} {...props} />;
}
