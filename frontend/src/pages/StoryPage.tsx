import { Link, Navigate, useParams } from 'react-router-dom';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { StoryRoom } from '@/components/StoryRoom';
import { ExhibitGallery } from '@/components/ExhibitGallery';
import { STORIES, STORY_UI } from '@/data/storyUi';
import { storyContent, useExhibitionContent } from '@/hooks/useExhibitionContent';
import { useLang } from '@/hooks/useLang';

/** หน้าหัวข้อนิทรรศการ: หัวเรื่อง → ภาพห้องที่มีบอร์ดพร้อมหมุด → ภาพประกอบ → หัวข้ออื่น */
export function StoryPage() {
  const { key } = useParams();
  const { ui } = useLang();
  const { data, failed } = useExhibitionContent();
  const story = STORIES.find((s) => s.key === key);
  if (!story) return <Navigate to="/" replace />;

  const { room, boards, photos } = data ? storyContent(story, data.rooms, data.exhibits) : { room: undefined, boards: [], photos: [] };

  return (
    <main className="home hm sp-page st-page">
      <SiteHeader />
      <section className="st-head">
        <span className="tp-kicker">{ui(story.kicker)}</span>
        <h1>{ui(story.title)}</h1>
        <p>{ui(story.lead)}</p>
        {data?.slug && (
          <Link to={`/exhibition/${data.slug}`} className="st-3d">
            <span aria-hidden="true">360°</span> {ui(STORY_UI.enter3d)}
          </Link>
        )}
      </section>

      {failed && <p className="home-error">{ui(STORY_UI.error)}</p>}
      {!failed && !data && <p className="hm-loading">{ui(STORY_UI.loading)}</p>}
      {room && boards.length > 0 && (
        <section className="st-room" aria-label={ui(STORY_UI.boards)}>
          <StoryRoom boards={boards} theme={story.theme} />
        </section>
      )}

      {room && photos.length > 0 && (
        <section className="tp-section st-photos">
          <header className="tp-section-head">
            <h2>{ui(STORY_UI.photos)}</h2>
          </header>
          <ExhibitGallery rooms={[room]} exhibits={photos} />
        </section>
      )}

      <section className="st-more">
        <h2>{ui(STORY_UI.otherStories)}</h2>
        <div className="st-more-grid">
          {STORIES.filter((s) => s.key !== story.key).map((s) => (
            <Link key={s.key} to={`/story/${s.key}`} className="st-more-card">
              <small>{ui(s.kicker)}</small>
              <b>{ui(s.title)}</b>
            </Link>
          ))}
          <Link to="/home?go=milestones" className="st-more-card">
            <small>{ui(STORY_UI.menuSub.history)}</small>
            <b>{ui(STORY_UI.menu.history)}</b>
          </Link>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
