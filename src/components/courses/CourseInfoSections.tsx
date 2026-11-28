import type { CourseInfoSection } from '@/types/course';

const URL_RE = /(https?:\/\/[^\s]+)/g;

/** Renders a value with line breaks kept and bare URLs turned into links. */
function InfoValue({ value }: { value: string }) {
  const parts = value.split(URL_RE);
  return (
    <dd className="m-0 text-(length:--text-sm) leading-(--leading-loose) break-words whitespace-pre-line text-(--color-text-primary)">
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all text-(--color-accent) underline underline-offset-2"
          >
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </dd>
  );
}

/**
 * Every labelled block the school publishes for a course (課前資訊 / 課程簡介 / 課程相關費用 /
 * 講師介紹), shown as-is so details like 雜費、保證金、材料費 aren't lost.
 */
export function CourseInfoSections({ sections }: { sections: CourseInfoSection[] }) {
  return (
    <div className="flex flex-col gap-(--space-5)">
      {sections.map((section) => (
        <section key={section.title}>
          <h3 className="m-0 mb-(--space-2) text-(length:--text-sm) font-semibold text-(--color-text-secondary)">
            {section.title}
          </h3>
          <dl className="m-0 flex flex-col divide-y divide-black/5 rounded-(--radius-lg) bg-(--color-surface-card)">
            {section.items.map((item, i) => (
              <div key={`${item.label}-${i}`} className="flex flex-col gap-1 px-(--space-4) py-(--space-3)">
                <dt className="text-(length:--text-xs) font-semibold text-(--color-text-muted)">{item.label}</dt>
                <InfoValue value={item.value} />
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
