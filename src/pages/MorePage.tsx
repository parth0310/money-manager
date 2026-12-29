import {
  ChevronRight,
  DatabaseBackup,
  FileSpreadsheet,
  Shapes,
  TriangleAlert,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router';
import { Field } from '../components/Field';
import { PageHeader } from '../components/PageHeader';
import { SegmentedControl } from '../components/SegmentedControl';
import { cardClass, selectClass, secondaryButton } from '../components/styles';
import { useDemo } from '../demo/store';
import { useAuth } from '../features/auth/context';

function MenuLink(props: {
  to: string;
  icon: LucideIcon;
  title: string;
  text: string;
}) {
  const { to, icon: Icon, title, text } = props;
  return (
    <li>
      <Link
        to={to}
        className="flex min-h-16 items-center gap-3 px-3 py-2.5 -outline-offset-2 hover:bg-brand-soft sm:px-4"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
          <Icon aria-hidden size={20} strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{title} </span>
          <span className="block text-sm text-ink-muted">{text}</span>
        </span>
        <ChevronRight aria-hidden className="text-ink-muted" size={20} />
      </Link>
    </li>
  );
}

export function MorePage() {
  const { theme, setTheme, monthStartDay, setMonthStartDay } = useDemo();
  const { displayName, signOut } = useAuth();

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <PageHeader title="More" />
      <ul className={cardClass}>
        <MenuLink
          to="/more/account"
          icon={UserRound}
          title="My account"
          text={displayName}
        />
        <MenuLink
          to="/more/categories"
          icon={Shapes}
          title="Categories"
          text="Names, icons, colors and order"
        />
        <MenuLink
          to="/more/export"
          icon={FileSpreadsheet}
          title="Export"
          text="Excel or CSV"
        />
        <MenuLink
          to="/more/backup"
          icon={DatabaseBackup}
          title="Backup and restore"
          text="Last backup 12 days ago"
        />
      </ul>

      <section aria-labelledby="settings" className="space-y-5">
        <h2 id="settings" className="px-1 font-semibold">
          Settings
        </h2>
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Theme</p>
          <SegmentedControl
            label="Theme"
            options={[
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
              { value: 'system', label: 'System' },
            ]}
            value={theme}
            onChange={setTheme}
          />
        </div>
        <Field
          label="First day of the month"
          hint="For example the day your salary arrives. In this preview, months still start on the 1st."
        >
          {(field) => (
            <select
              {...field}
              value={monthStartDay}
              onChange={(event) => {
                setMonthStartDay(Number(event.target.value));
              }}
              className={selectClass}
            >
              {Array.from({ length: 31 }, (_, index) => (
                <option key={index} value={index + 1}>
                  {index + 1}
                </option>
              ))}
            </select>
          )}
        </Field>
      </section>

      <ul className={cardClass}>
        <MenuLink
          to="/more/states"
          icon={TriangleAlert}
          title="Loading and error screens"
          text="Only in this design preview"
        />
      </ul>
      <button
        type="button"
        className={`${secondaryButton} w-full`}
        onClick={() => {
          void signOut('local');
        }}
      >
        Sign out
      </button>
    </div>
  );
}
