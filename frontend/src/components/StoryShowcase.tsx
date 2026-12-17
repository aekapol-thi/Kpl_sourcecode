import { Link } from 'react-router-dom';
import { STORIES, STORY_UI } from '@/data/storyUi';
import { storyContent } from '@/hooks/useExhibitionContent';
import { useLang } from '@/hooks/useLang';
import type { Exhibit, Room } from '@/types';

interface Props {
  rooms: Room[];
  exhibits: Exhibit[];
}

/**
 * หน้าแรก: การ์ดเข้าชมนิทรรศการที่ 1 · 2 · สวนดอกไม้ — แต่ละการ์ดเป็น "ผนังห้องย่อส่วน" ที่ตั้งบอร์ดจริงพร้อมหมุดเลข
 * กดการ์ดไปหน้าห้องของหัวข้อนั้น (อ่านบอร์ดเต็ม + ภาพประกอบ)
 */
export function StoryShowcase({ rooms, exhibits }: Props) {
  const { ui } = useLang();
  const cards = STORIES.map((s) => {
    const { boards, photos } = storyContent(s, rooms, exhibits);
    return { s, boards, photos };
  });

  return (
    <section className="tp-section ss-section" id="stories">
      <header className="tp-section-head">
        <div>
          <span className="tp-kicker">✦ {ui(STORY_UI.showKicker)}</span>
          <h2>{ui(STORY_UI.showTitle)}</h2>
          <p>{ui(STORY_UI.showDesc)}</p>
        </div>
      </header>
      <div className="ss-grid">
        {cards.map(({ s, boards, photos }) => (
          <Link key={s.key} to={`/story/${s.key}`} className={`ss-card ss-${s.theme}`}>
            <span className="ss-wall" aria-hidden="true">
              <span className="ss-trim" />
              <span className="ss-boards">
                {boards.slice(0, s.theme === 'garden' ? 6 : 4).map((b, i) => (
                  <span className="ss-board" key={b.id}>
                    <i>{i + 1}</i>
                    {b.image_urls?.[0] && <img src={b.image_urls[0]} alt="" loading="lazy" decoding="async" />}
                  </span>
                ))}
              </span>
              <span className="ss-floor" />
            </span>
            <span className="ss-body">
              <small>{ui(s.kicker)}</small>
              <b>{ui(s.title)}</b>
              <span className="ss-lead">{ui(s.lead)}</span>
              <span className="ss-meta">
                {boards.length > 0 && (
                  <span>
                    ◈ {boards.length} {ui(s.theme === 'garden' ? STORY_UI.unitFlowers : STORY_UI.unitBoards)}
                  </span>
                )}
                {photos.length > 0 && (
                  <span>
                    ▣ {photos.length} {ui(STORY_UI.unitPhotos)}
                  </span>
                )}
              </span>
              <span className="ss-cta">{ui(STORY_UI.showEnter)} →</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
