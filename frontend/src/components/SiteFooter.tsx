import { DeveloperCredit } from '@/components/DeveloperCredit';
import { HOME_UI } from '@/data/homeUi';
import { useLang } from '@/hooks/useLang';

export function SiteFooter() {
  const { ui } = useLang();
  return (
    <footer className="tp-footer sp-foot">
      <span className="tp-copy">
        <span>© 2569 / 2026 {ui(HOME_UI.footer.rights)}</span>
        <DeveloperCredit prefix={ui(HOME_UI.footer.creditPrefix)} />
      </span>
    </footer>
  );
}
