import { useState } from 'react';
import type { CourseInfoSection } from '@/types/course';
import { cn } from '@/lib/utils';
import { DetailCard, RichText } from '@/components/courses/CourseInfoSections';

type Item = CourseInfoSection['items'][number];

/** First item whose label starts with one of `prefixes` (labels vary slightly between schools). */
function pick(items: Item[], ...prefixes: string[]): Item | undefined {
  return items.find((it) => prefixes.some((p) => it.label.startsWith(p)));
}

/** '雜費(電腦、冷氣、場地、設備等費用)' → { main: '雜費', note: '電腦、冷氣、場地、設備等費用' } */
function splitLabel(label: string) {
  const m = label.match(/^(.+?)\s*[（(](.+)[)）]\s*$/);
  return m ? { main: m[1], note: m[2] } : { main: label.replace(/[?？]$/, ''), note: '' };
}

const CLAMP_CHARS = 220;

/** Long free text (teacher bios run to 2,000+ characters) folds after a few lines. */
function LongText({ value, className }: { value: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const long = value.length > CLAMP_CHARS;
  return (
    <div className={className}>
      <p className={cn('m-0 break-words whitespace-pre-line', long && !open && 'line-clamp-4')}>
        <RichText value={value} />
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setOpen(!open)}
          className="mt-1 cursor-pointer border-0 bg-transparent p-0 text-(length:--text-sm) font-medium text-(--color-accent) hover:underline"
        >
          {open ? '收合' : '顯示全部'}
        </button>
      )}
    </div>
  );
}

/** Small uppercase-style label used inside the richer blocks. */
function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-1 text-(length:--text-xs) font-semibold tracking-(--tracking-wide) text-(--color-text-secondary)">
      {children}
    </div>
  );
}

/** Compact label → value rows for the minor fields left over in a section. */
function MetaRows({ items }: { items: Item[] }) {
  if (items.length === 0) return null;
  return (
    <dl className="m-0 flex flex-col divide-y divide-black/5">
      {items.map((it, i) => (
        <div key={`${it.label}-${i}`} className="flex flex-col gap-0.5 py-2.5 sm:grid sm:grid-cols-[8rem_1fr] sm:gap-4">
          <dt className="text-(length:--text-sm) text-(--color-text-secondary)">{splitLabel(it.label).main}</dt>
          <dd className="m-0 text-(length:--text-sm) leading-(--leading-normal) break-words whitespace-pre-line text-(--color-text-primary)">
            <RichText value={it.value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * 課程簡介: 理念 and 目標 read as prose (the part people actually read); 旁聽、書目、教材
 * drop to a quieter strip underneath.
 */
export function IntroSection({ section, id }: { section: CourseInfoSection; id?: string }) {
  const prose = [pick(section.items, '課程理念', '課程介紹'), pick(section.items, '課程目標')].filter(
    (x): x is Item => !!x,
  );
  const rest = section.items.filter((it) => !prose.includes(it));
  return (
    <DetailCard title={section.title} id={id}>
      <div className="flex flex-col gap-5 px-5 py-4">
        {prose.map((it) => (
          <div key={it.label}>
            <Eyebrow>{it.label}</Eyebrow>
            <LongText
              value={it.value}
              className="text-(length:--text-md) leading-(--leading-loose) text-(--color-text-primary)"
            />
          </div>
        ))}
      </div>
      {rest.length > 0 && (
        <div className="rounded-b-(--radius-lg) border-t border-black/6 bg-(--color-white-muted) px-5 py-1">
          <MetaRows items={rest} />
        </div>
      )}
    </DetailCard>
  );
}

/** 課前資訊: four short answers, laid out as tiles you can scan at a glance. */
export function PrepSection({ section, id }: { section: CourseInfoSection; id?: string }) {
  return (
    <DetailCard title={section.title} id={id}>
      <div className="grid gap-2 p-3 sm:grid-cols-2">
        {section.items.map((it, i) => (
          <div key={`${it.label}-${i}`} className="rounded-(--radius-md) bg-(--color-surface-bg) px-4 py-3">
            <Eyebrow>{splitLabel(it.label).main}</Eyebrow>
            <div className="text-(length:--text-base) leading-(--leading-normal) break-words whitespace-pre-line text-(--color-text-primary)">
              <RichText value={it.value} />
            </div>
          </div>
        ))}
      </div>
    </DetailCard>
  );
}

/**
 * 課程相關費用, right under the intro: label (with its parenthetical as a hint) beside the
 * amount; short amounts are bold so the numbers stand out from the explanations.
 */
export function FeeCard({ section }: { section: CourseInfoSection }) {
  return (
    <DetailCard title={section.title}>
      <dl className="m-0 flex flex-col divide-y divide-black/5">
        {section.items.map((it, i) => {
          const { main, note } = splitLabel(it.label);
          const short = it.value.length <= 14 && !it.value.includes('\n');
          return (
            <div key={`${it.label}-${i}`} className="flex flex-col gap-1 px-5 py-3 sm:grid sm:grid-cols-[11rem_1fr] sm:gap-4">
              <dt className="text-(length:--text-sm) text-(--color-text-secondary)">
                {main}
                {note && <span className="block text-(length:--text-xs) text-(--color-text-muted)">{note}</span>}
              </dt>
              <dd
                className={cn(
                  'm-0 leading-(--leading-normal) break-words whitespace-pre-line text-(--color-text-primary)',
                  short ? 'text-(length:--text-base) font-semibold tabular-nums' : 'text-(length:--text-sm)',
                )}
              >
                <RichText value={it.value} />
              </dd>
            </div>
          );
        })}
      </dl>
    </DetailCard>
  );
}

const LINK_LABELS = ['臉書', '部落格', 'Facebook', 'Blog', '網站', 'Instagram', 'YouTube'];

/**
 * 講師介紹 on a tinted panel so it reads as "about the person", not about the course:
 * name + 現職 as a profile header, 簡介 as prose, links as pills, the rest as quiet rows.
 */
export function TeacherSection({
  section, id, fallbackName,
}: {
  section: CourseInfoSection;
  id?: string;
  fallbackName?: string;
}) {
  const name = pick(section.items, '講師')?.value || fallbackName || '講師';
  const title = pick(section.items, '現職');
  const bio = pick(section.items, '簡介');
  const links = section.items.filter(
    (it) => LINK_LABELS.some((l) => it.label.includes(l)) && /https?:\/\//.test(it.value),
  );
  const rest = section.items.filter(
    (it) => !it.label.startsWith('講師') && it !== title && it !== bio && !links.includes(it)
      && !LINK_LABELS.some((l) => it.label.includes(l)),
  );

  return (
    <section id={id} className="scroll-mt-(--header-height) rounded-(--radius-lg) bg-(--color-accent-subtle)/45 p-5">
      <h2 className="m-0 mb-4 text-(length:--text-base) font-semibold">{section.title}</h2>
      <div className="flex items-start gap-3">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-(--color-accent) text-(length:--text-lg) font-bold text-white">
          {name[0]}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-(length:--text-lg) font-semibold">{name}</div>
          {title && (
            <div className="text-(length:--text-sm) leading-(--leading-normal) whitespace-pre-line text-(--color-text-secondary)">
              {title.value}
            </div>
          )}
          {links.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {links.map((l) => (
                <a
                  key={l.label}
                  href={l.value.match(/https?:\/\/\S+/)?.[0]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-7 items-center rounded-full bg-(--color-white) px-3 text-(length:--text-sm) text-(--color-accent) no-underline hover:underline"
                >
                  {splitLabel(l.label).main} ↗
                </a>
              ))}
            </div>
          )}
        </div>
      </div>

      {bio && (
        <LongText
          value={bio.value}
          className="mt-4 text-(length:--text-base) leading-(--leading-loose) text-(--color-text-primary)"
        />
      )}

      {rest.length > 0 && (
        <div className="mt-4 rounded-(--radius-md) bg-(--color-white)/70 px-4 py-1">
          <dl className="m-0 flex flex-col divide-y divide-black/5">
            {rest.map((it, i) => (
              <div key={`${it.label}-${i}`} className="py-2.5">
                <dt className="text-(length:--text-xs) font-semibold text-(--color-text-secondary)">{it.label}</dt>
                <dd className="m-0 mt-0.5 text-(length:--text-sm) leading-(--leading-normal) text-(--color-text-primary)">
                  <LongText value={it.value} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}
