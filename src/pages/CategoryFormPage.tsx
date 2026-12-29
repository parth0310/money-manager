import { useState } from 'react';
import { useParams } from 'react-router';
import { CategoryIcon } from '../components/CategoryIcon';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Field } from '../components/Field';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/states';
import {
  inputClass,
  selectClass,
  primaryButton,
  secondaryButton,
} from '../components/styles';
import { useToast } from '../components/Toast';
import { useGoBack } from '../components/useGoBack';
import { useQueryState } from '../components/useQueryState';
import { useDemo } from '../demo/store';
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  type Category,
} from '../lib/categories';

const choiceClass =
  'grid min-h-14 cursor-pointer place-items-center rounded-xl border border-line hover:bg-brand-soft has-checked:border-brand has-checked:ring-1 has-checked:ring-brand has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand';

export function CategoryFormPage() {
  const { id } = useParams();
  const { categories } = useDemo();
  const { oneOf } = useQueryState();
  const category = categories.find((item) => item.id === id);

  if (id && !category) {
    return (
      <div className="mx-auto max-w-xl">
        <PageHeader title="Edit category" backTo="/more/categories" />
        <EmptyState title="This category no longer exists" />
      </div>
    );
  }
  return (
    <CategoryForm
      key={id}
      isNew={!category}
      initial={
        category ?? {
          id: '',
          name: '',
          kind: oneOf('kind', ['expense', 'income'], 'expense'),
          icon: 'other',
          color: 'teal',
          archived: false,
        }
      }
    />
  );
}

function CategoryForm(props: { initial: Category; isNew: boolean }) {
  const { initial, isNew } = props;
  const { saveCategory } = useDemo();
  const showToast = useToast();
  const goBack = useGoBack('/more/categories');
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string>();

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title={isNew ? 'Add category' : 'Edit category'}
        backTo="/more/categories"
      />
      <form
        noValidate
        className="space-y-5 pt-1"
        onSubmit={(event) => {
          event.preventDefault();
          const name = draft.name.trim();
          if (!name) {
            setError('Enter a name');
            return;
          }
          saveCategory({
            ...draft,
            name,
            id: isNew ? crypto.randomUUID() : draft.id,
          });
          showToast(isNew ? 'Category added' : 'Changes saved');
          goBack();
        }}
      >
        <Field label="Name" error={error}>
          {(field) => (
            <input
              {...field}
              autoComplete="off"
              maxLength={40}
              value={draft.name}
              onChange={(event) => {
                setDraft({ ...draft, name: event.target.value });
                setError(undefined);
              }}
              className={inputClass}
            />
          )}
        </Field>
        <fieldset>
          <legend className="pb-1.5 text-sm font-medium">Color</legend>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {CATEGORY_COLORS.map((color) => (
              <label key={color} className={`${choiceClass} py-2 text-xs`}>
                <input
                  type="radio"
                  name="color"
                  checked={draft.color === color}
                  onChange={() => {
                    setDraft({ ...draft, color });
                  }}
                  className="sr-only"
                />
                <CategoryIcon icon={draft.icon} color={color} />
                <span className="pt-1 capitalize">{color}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="pb-1.5 text-sm font-medium">Icon</legend>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-6">
            {CATEGORY_ICONS.map((icon) => (
              <label key={icon} className={choiceClass}>
                <input
                  type="radio"
                  name="icon"
                  aria-label={icon}
                  checked={draft.icon === icon}
                  onChange={() => {
                    setDraft({ ...draft, icon });
                  }}
                  className="sr-only"
                />
                <CategoryIcon icon={icon} color={draft.color} />
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" className={`${primaryButton} w-full`}>
          {isNew ? 'Add category' : 'Save changes'}
        </button>
      </form>
      {!isNew && <CategoryActions category={initial} onDone={goBack} />}
    </div>
  );
}

function CategoryActions(props: { category: Category; onDone: () => void }) {
  const { category, onDone } = props;
  const { categories, saveCategory, mergeCategory } = useDemo();
  const showToast = useToast();
  const [targetId, setTargetId] = useState('');
  const [isMerging, setIsMerging] = useState(false);
  const target = categories.find(({ id }) => id === targetId);

  return (
    <div className="mt-6 space-y-5 border-t border-line pt-5">
      <button
        type="button"
        className={`${secondaryButton} w-full`}
        onClick={() => {
          saveCategory({ ...category, archived: !category.archived });
          showToast(
            category.archived ? 'Category restored' : 'Category archived',
          );
          onDone();
        }}
      >
        {category.archived ? 'Restore category' : 'Archive category'}
      </button>
      <Field
        label="Merge into another category"
        hint={`Moves all entries there and removes ${category.name}.`}
      >
        {(field) => (
          <select
            {...field}
            value={targetId}
            onChange={(event) => {
              setTargetId(event.target.value);
            }}
            className={selectClass}
          >
            <option value="">Choose a category</option>
            {categories
              .filter(
                ({ id, kind, archived }) =>
                  id !== category.id && kind === category.kind && !archived,
              )
              .map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
          </select>
        )}
      </Field>
      {target && (
        <button
          type="button"
          className={`${secondaryButton} w-full`}
          onClick={() => {
            setIsMerging(true);
          }}
        >
          Merge into {target.name}
        </button>
      )}
      <ConfirmDialog
        open={isMerging}
        title={`Merge ${category.name} into ${target?.name ?? ''}?`}
        text="All entries move to the other category. This cannot be undone."
        confirmLabel="Merge"
        onClose={() => {
          setIsMerging(false);
        }}
        onConfirm={() => {
          setIsMerging(false);
          onDone();
          mergeCategory(category.id, targetId);
          showToast('Categories merged');
        }}
      />
    </div>
  );
}
