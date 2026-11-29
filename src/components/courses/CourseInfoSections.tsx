import type { CourseInfoSection } from '@/types/course';
import { cn } from '@/lib/utils';
import { reflow } from '@/lib/text';

const URL_RE = /(https?:\/\/[^\s]+)/g;

/** Text with real line breaks kept (hard wraps joined) and bare URLs turned into links. */
export function RichText({ value }: { value: string }) {
  const parts = reflow(value).split(URL_RE);
  return (
    <>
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
    </>
  );
}

/** Card shell shared by every block on the course page, with an h2 title. */
export function DetailCard({
  title, id, children, className,
}: {
  title: string;
  id?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cn('scroll-mt-(--header-height) rounded-(--radius-lg) border border-black/6 bg-(--color-white)', className)}>
      <h2 className="m-0 border-b border-black/6 px-5 py-3 text-(length:--text-base) font-semibold text-(--color-text-primary)">
        {title}
      </h2>
      {children}
    </section>
  );
}

/**
 * One labelled block the school publishes for a course (課前資訊 / 課程簡介 / 課程相關費用 / 講師介紹),
 * shown as-is so details like 雜費、保證金、材料費 aren't lost. Label and value sit side by side
 * from md up, stacked on phones.
 */
export function InfoSectionCard({ section, id }: { section: CourseInfoSection; id?: string }) {
  return (
    <DetailCard title={section.title} id={id}>
      <dl className="m-0 divide-y divide-black/5">
        {section.items.map((item, i) => (
          <div
            key={`${item.label}-${i}`}
            className="flex flex-col gap-1 px-5 py-3 md:grid md:grid-cols-[9rem_1fr] md:gap-4"
          >
            <dt className="text-(length:--text-sm) font-medium text-(--color-text-secondary)">{item.label}</dt>
            <dd className="m-0 text-(length:--text-base) leading-(--leading-loose) break-words whitespace-pre-line text-(--color-text-primary)">
              <RichText value={item.value} />
            </dd>
          </div>
        ))}
      </dl>
    </DetailCard>
  );
}
