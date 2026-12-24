import Link from "next/link";
import Icon from "@/components/ui/Icon";
import Reveal from "@/components/ui/Reveal";
import Logo from "@/components/ui/Logo";
import { footerColumns, noelActif, socials } from "@/data/site";
import { getCatalogue } from "@/data/products";
import PaymentMethods from "@/components/PaymentMethods";
import s from "./Footer.module.css";

export default async function Footer() {
  const { lienVisible } = await getCatalogue();
  return (
    <footer className={s.footer}>
      {noelActif() && (
        <svg className={s.lights} width="100%" height="26" aria-hidden="true" focusable="false">
          <defs>
            <pattern id="noel-lumieres" width="64" height="26" patternUnits="userSpaceOnUse">
              <path d="M0 2Q32 12 64 2" fill="none" stroke="#c9a45c" strokeWidth="1" />
              <path d="M32 7v4" stroke="#c9a45c" strokeWidth="1" />
              <circle cx="32" cy="14" r="3" fill="#e6cf9a" />
              <circle cx="0" cy="3" r="1.4" fill="#c9a45c" />
            </pattern>
          </defs>
          <rect width="100%" height="26" fill="url(#noel-lumieres)" />
        </svg>
      )}
      <div data-reveal className={`container ${s.main}`}>
        <div className={s.brand}>
          <Reveal>
            <Logo tone="light" />
          </Reveal>
          <p className={s.about}>
            Soins, beauté et bien-être, sélectionnés avec exigence. Livraison partout au Bénin.
          </p>
          <div className={s.brandRow}>
            <PaymentMethods className={s.payDesktop} />
          <ul className={s.socials}>
            {socials.map((so) => (
              <li key={so.icon}>
                <a href={so.href} aria-label={so.label} target="_blank" rel="noopener noreferrer">
                  <Icon name={so.icon} size={20} />
                </a>
              </li>
            ))}
          </ul>
          </div>
        </div>

        {footerColumns.map((col) => (
          <nav key={col.title} aria-label={col.title} className={s.col}>
            <h3 className={s.colTitle}>{col.title}</h3>
            <ul>
              {col.links.filter((l) => lienVisible(l.href)).map((l) => (
                <li key={l.href + l.label}>
                  <Link href={l.href}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <PaymentMethods className={s.payMobile} />
      </div>

      <div className={`container ${s.legal}`}>
        <p>© {new Date().getFullYear()} COSMETEO. Tous droits réservés.</p>
        <ul>
          <li>
            <Link href="/mentions-legales">Mentions légales</Link>
          </li>
          <li>
            <Link href="/cgv">CGV</Link>
          </li>
          <li>
            <Link href="/confidentialite">Confidentialité</Link>
          </li>
        </ul>
      </div>
    </footer>
  );
}
