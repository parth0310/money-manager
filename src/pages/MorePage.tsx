import {
  Bookmark,
  CalendarSync,
  ChevronRight,
  DatabaseBackup,
  FileSpreadsheet,
  Shapes,
  Split,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { Link } from 'react-router';
import { Field } from '../components/Field';
import { PageHeader } from '../components/PageHeader';
import { SegmentedControl } from '../components/SegmentedControl';
import { cardClass, selectClass, secondaryButton } from '../components/styles';
import { useBook } from '../data/context';
import { useAction } from '../data/useAction';
import { useAuth } from '../features/auth/context';
import { formatMoment, formatRange, monthOf } from '../lib/dates';
import { rangeOfMonth } from '../lib/periods';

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
  const { runQuietly } = useAction();
  const {
    today,
    theme,
    setTheme,
    monthStartDay,
    setMonthStartDay,
    lastBackupAt,
    isReadOnly,
    splitwise,
    imports,
  } = useBook();
  const waiting = imports.filter(({ status }) => status === 'pending').length;
  const { displayName, signOut } = useAuth();
  const january = rangeOfMonth(
    { year: monthOf(today).year, month: 1 },
    monthStartDay,
  );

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
          to="/more/repeating"
          icon={CalendarSync}
          title="Repeating entries"
          text="Rent, salary and other regular entries"
        />
        <MenuLink
          to="/more/bookmarks"
          icon={Bookmark}
          title="Bookmarks"
          text="Templates for quick entries"
        />
        {splitwise && (
          <MenuLink
            to="/more/splitwise"
            icon={Split}
            title="Splitwise"
            text={
              waiting > 0
                ? `${waiting} to review`
                : splitwise.isConnected
                  ? 'Nothing to review'
                  : 'Not connected'
            }
          />
        )}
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
          text={
            lastBackupAt
              ? `Last backup: ${formatMoment(lastBackupAt)}`
              : 'No backup yet'
          }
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
            disabled={isReadOnly}
            onChange={(next) => {
              runQuietly(() => setTheme(next));
            }}
          />
        </div>
        <Field
          label="First day of the month"
          hint={
            monthStartDay === 1
              ? 'For example the day your salary arrives.'
              : `Each month is named after the day it starts. January is ${formatRange(january.from, january.to)}.`
          }
        >
          {(field) => (
            <select
              {...field}
              value={monthStartDay}
              disabled={isReadOnly}
              onChange={(event) => {
                const day = Number(event.target.value);
                runQuietly(() => setMonthStartDay(day));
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
