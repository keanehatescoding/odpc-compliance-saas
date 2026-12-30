import Image from "next/image";
import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex shrink-0 items-center">
      <Image src="/kinga.svg" alt="Kinga" width={119} height={30} unoptimized />
    </Link>
  );
}
