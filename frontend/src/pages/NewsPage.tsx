import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { api } from '@/services/api';
import { DEFAULT_NEWS, type NewsItem } from '@/data/newsDefault';
import { HOME_UI } from '@/data/homeUi';
import { useLang } from '@/hooks/useLang';

export function NewsPage() {
  const { id } = useParams<{ id: string }>();
  const { lang, ui } = useLang();
  const [items, setItems] = useState<NewsItem[]>(DEFAULT_NEWS);

  useEffect(() => {
    // เซิร์ฟเวอร์ไม่มีข่าว/เชื่อมต่อไม่ได้ → ใช้ข่าวตั้งต้นที่ฝังไว้
    api
      .listNews()
      .then((list) => {
        if (list.length) setItems(list);
      })
      .catch(() => undefined);
  }, []);

  const current = id ? items.find((n) => n.id === id) : undefined;
  const locale = lang === 'th' ? 'th-TH' : lang === 'zh' ? 'zh-CN' : 'en-GB';
  const fmt = (d?: string | null) => (d ? new Date(d).toLocaleDateString(locale, { dateStyle: 'long' }) : '');

  return (
    <main className="home hm sp-page">
      <SiteHeader />
      <section className="sp-wrap">
        {id ? (
          <article className="tp-panel sp-article">
            <Link to="/news" className="sp-back">← {ui(HOME_UI.news.back)}</Link>
            {current ? (
              <>
                <h1>{ui(current.title)}</h1>
                {current.published_at && <time>{fmt(current.published_at)}</time>}
                {current.image_url && <img src={current.image_url} alt="" loading="lazy" />}
                <p className="sp-body">{ui(current.body)}</p>
              </>
            ) : (
              <p>{ui(HOME_UI.news.notFound)}</p>
            )}
          </article>
        ) : (
          <>
            <div className="tp-section-head">
              <span className="tp-kicker">NEWS</span>
              <h1 className="sp-h1">{ui(HOME_UI.news.title)}</h1>
              <p>{ui(HOME_UI.news.desc)}</p>
            </div>
            <div className="sp-grid">
              {items.map((n) => (
                <Link to={`/news/${n.id}`} className="tp-panel sp-card sp-news" key={n.id}>
                  {n.image_url && <img src={n.image_url} alt="" loading="lazy" />}
                  {n.published_at && <time>{fmt(n.published_at)}</time>}
                  <h3>{ui(n.title)}</h3>
                  <p>{ui(n.summary)}</p>
                  <span className="sp-more">{ui(HOME_UI.news.read)} →</span>
                </Link>
              ))}
            </div>
          </>
        )}
      </section>
      <SiteFooter />
    </main>
  );
}
