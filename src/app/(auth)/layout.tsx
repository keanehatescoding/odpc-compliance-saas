import { LegalLinks } from "@/components/legal-links";
import { Logo } from "@/components/logo";
import { AuthIllustration } from "./illustration";
import styles from "./auth.module.css";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh bg-[#fcfaf3] text-[#073626] lg:grid-cols-[52%_48%]">
      <div className="flex min-w-0 flex-col px-6 py-8 sm:px-12">
        <header className="mx-auto w-full max-w-[28rem] lg:max-w-none">
          <Logo />
        </header>
        <main className={styles.form}>{children}</main>
        <LegalLinks className="justify-center text-xs font-medium text-stone-600" />
      </div>
      <AuthIllustration />
    </div>
  );
}
