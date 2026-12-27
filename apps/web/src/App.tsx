import { useEffect, useState } from "react";

import {
  ArrowDownToLine,
  ArrowRight,
  Check,
  ChevronDown,
  CirclePlay,
  Code2,
  Command,
  ExternalLink,
  Menu,
  MonitorDown,
  Play,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

type Page = "home" | "downloads" | "changelog";

const pageFromPath = (): Page => {
  const path = window.location.pathname.replace(/\/$/, "");
  if (path === "/downloads") return "downloads";
  if (path === "/changelog") return "changelog";
  return "home";
};

const paths: Record<Page, string> = {
  home: "/",
  downloads: "/downloads",
  changelog: "/changelog",
};

function App() {
  const [page, setPage] = useState<Page>(pageFromPath);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onPopState = () => setPage(pageFromPath());
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function navigate(nextPage: Page) {
    window.history.pushState({}, "", paths[nextPage]);
    setPage(nextPage);
    setMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function link(nextPage: Page, label: React.ReactNode, className = "") {
    return (
      <a
        className={className}
        href={paths[nextPage]}
        onClick={(event) => {
          event.preventDefault();
          navigate(nextPage);
        }}
      >
        {label}
      </a>
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f8f5] text-[#20251f]">
      <header className="site-header">
        <div className="nav-wrap">
          {link(
            "home",
            <>
              <span className="brand-mark">
                <Play size={15} fill="currentColor" />
              </span>
              <span>
                ytd<span className="brand-dot">.</span>
              </span>
            </>,
            "brand",
          )}
          <nav className="desktop-nav" aria-label="Main navigation">
            {link(
              "home",
              "Overview",
              page === "home" ? "nav-link active" : "nav-link",
            )}
            {link(
              "downloads",
              "Downloads",
              page === "downloads" ? "nav-link active" : "nav-link",
            )}
            {link(
              "changelog",
              "Changelog",
              page === "changelog" ? "nav-link active" : "nav-link",
            )}
          </nav>
          <div className="nav-actions">
            <a
              className="github-link"
              href="https://github.com/micleal/yt-dlp-app"
              target="_blank"
              rel="noreferrer"
              aria-label="YTD on GitHub"
            >
              <Code2 size={18} />
            </a>
            {link(
              "downloads",
              <>
                <ArrowDownToLine size={16} /> Get the app
              </>,
              "button button-dark nav-cta",
            )}
            <button
              className="mobile-menu-button"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav className="mobile-nav">
            {link("home", "Overview")}
            {link("downloads", "Downloads")}
            {link("changelog", "Changelog")}
          </nav>
        )}
      </header>

      {page === "home" && <HomePage link={link} />}
      {page === "downloads" && <DownloadsPage />}
      {page === "changelog" && <ChangelogPage />}

      <footer className="site-footer">
        <div className="footer-main">
          <div>
            <a
              className="brand footer-brand"
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate("home");
              }}
            >
              <span className="brand-mark">
                <Play size={15} fill="currentColor" />
              </span>
              <span>
                ytd<span className="brand-dot">.</span>
              </span>
            </a>
            <p>Your videos, your way.</p>
          </div>
          <div className="footer-links">
            <span>Explore</span>
            {link("downloads", "Downloads")}
            {link("changelog", "Changelog")}
            <a
              href="https://github.com/micleal/yt-dlp-app"
              target="_blank"
              rel="noreferrer"
            >
              GitHub <ExternalLink size={13} />
            </a>
          </div>
          <div className="footer-note">
            <span>Made for the moments worth keeping.</span>
            <span className="footer-status">
              <i /> Built in the open
            </span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 YTD Studio</span>
          <span>Free. Open source. Yours.</span>
        </div>
      </footer>
    </div>
  );
}

function HomePage({
  link,
}: {
  link: (
    page: Page,
    label: React.ReactNode,
    className?: string,
  ) => React.ReactNode;
}) {
  return (
    <>
      <main>
        <section className="hero section-wrap">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-spark">
                <Sparkles size={13} />
              </span>{" "}
              A little more room to enjoy
            </div>
            <h1>
              Good videos.
              <br />
              <span>Right where</span>
              <br />
              you want them.
            </h1>
            <p className="hero-lede">
              Save videos from across the web, then watch them on your own time.
              YTD Studio keeps the whole experience simple.
            </p>
            <div className="hero-buttons">
              {link(
                "downloads",
                <>
                  <ArrowDownToLine size={17} /> Download YTD Studio{" "}
                  <ArrowRight size={16} />
                </>,
                "button button-dark button-large",
              )}
              {link(
                "changelog",
                <>
                  See what’s new <ArrowRight size={15} />
                </>,
                "text-button",
              )}
            </div>
            <div className="hero-proof">
              <span className="proof-icon">
                <ShieldCheck size={15} />
              </span>
              <span>Free and open source</span>
              <span className="proof-separator">·</span>
              <span>Windows, macOS & Linux</span>
            </div>
          </div>
          <div
            className="hero-art"
            aria-label="Illustration of the YTD Studio video library"
          >
            <div className="art-sun" />
            <div className="art-scribble">
              your little
              <br />
              corner of the web
            </div>
            <div className="app-window">
              <div className="app-topbar">
                <div className="window-dots">
                  <i />
                  <i />
                  <i />
                </div>
                <span>YTD Studio</span>
                <Command size={13} />
              </div>
              <div className="app-body">
                <div className="app-sidebar">
                  <div className="mini-brand">
                    <span className="brand-mark">
                      <Play size={9} fill="currentColor" />
                    </span>{" "}
                    library
                  </div>
                  <div className="side-item selected">
                    <CirclePlay size={13} /> All videos <span>12</span>
                  </div>
                  <div className="side-item">
                    <ArrowDownToLine size={13} /> Downloads
                  </div>
                  <div className="side-label">COLLECTIONS</div>
                  <div className="side-item">✳ &nbsp; Weekend watch</div>
                  <div className="side-item">◉ &nbsp; Tutorials</div>
                  <div className="sidebar-bottom">
                    <div className="storage-line">
                      <span>Storage</span>
                      <span>2.4 / 8 GB</span>
                    </div>
                    <div className="storage-track">
                      <i />
                    </div>
                  </div>
                </div>
                <div className="app-content">
                  <div className="app-greeting">
                    <div>
                      <small>YOUR LIBRARY</small>
                      <strong>
                        Good afternoon <span>✳</span>
                      </strong>
                    </div>
                    <div className="avatar">m</div>
                  </div>
                  <div className="fake-search">
                    <span>⌕ &nbsp; Paste a video link to get started</span>
                    <span className="search-enter">↵</span>
                  </div>
                  <div className="video-heading">
                    <strong>Picked for later</strong>
                    <span>View all ↗</span>
                  </div>
                  <div className="video-grid">
                    <VideoCard
                      variant="sea"
                      title="A slower kind of morning"
                      meta="8:42 · by little moments"
                    />
                    <VideoCard
                      variant="clay"
                      title="The art of making things"
                      meta="14:08 · studio notes"
                    />
                    <VideoCard
                      variant="field"
                      title="Somewhere in the hills"
                      meta="6:31 · outside, mostly"
                    />
                    <VideoCard
                      variant="night"
                      title="Notes from the coast"
                      meta="11:20 · blue hour"
                    />
                  </div>
                </div>
              </div>
            </div>
            <div className="floating-note">
              <span className="download-check">
                <Check size={12} />
              </span>
              <div>
                <strong>Ready when you are</strong>
                <small>Your downloads, all in one place</small>
              </div>
            </div>
            <div className="art-star star-one">✳</div>
            <div className="art-star star-two">✦</div>
          </div>
        </section>

        <section className="ticker">
          <div className="ticker-inner">
            <span>Find it</span>
            <i>✳</i>
            <span>Save it</span>
            <i>✳</i>
            <span>Watch it</span>
            <i>✳</i>
            <span>Keep it yours</span>
            <i>✳</i>
            <span>Find it</span>
            <i>✳</i>
            <span>Save it</span>
            <i>✳</i>
            <span>Watch it</span>
          </div>
        </section>

        <section className="features section-wrap">
          <div className="section-intro">
            <div className="eyebrow">MADE FOR YOUR FLOW</div>
            <h2>
              Less fiddling.
              <br />
              <span>More watching.</span>
            </h2>
            <p>
              All the useful bits, tucked into a tidy little app that gets out
              of the way.
            </p>
          </div>
          <div className="feature-list">
            <Feature
              number="01"
              icon={<ArrowDownToLine size={19} />}
              title="A link is all it takes"
              body="Drop in a video link and YTD Studio handles the rest. Pick your quality and save it for later."
            />
            <Feature
              number="02"
              icon={<CirclePlay size={19} />}
              title="Your own little library"
              body="Keep everything together, find it when you need it, and make collections that make sense to you."
            />
            <Feature
              number="03"
              icon={<MonitorDown size={19} />}
              title="Watch on your terms"
              body="Built-in playback means your downloads are ready to watch, no extra apps or setup required."
            />
          </div>
        </section>

        <section className="cta-band">
          <div className="cta-inner">
            <div className="cta-deco">✳</div>
            <div className="eyebrow">YOUR NEXT WATCH IS WAITING</div>
            <h2>
              Make space for
              <br />
              <span>the good stuff.</span>
            </h2>
            <p>
              Get YTD Studio and make the internet feel a little more yours.
            </p>
            {link(
              "downloads",
              <>
                Find your download <ArrowRight size={16} />
              </>,
              "button button-light button-large",
            )}
          </div>
        </section>
      </main>
    </>
  );
}

function VideoCard({
  variant,
  title,
  meta,
}: {
  variant: string;
  title: string;
  meta: string;
}) {
  return (
    <div className="video-card">
      <div className={`thumb thumb-${variant}`}>
        <div className="thumb-sun" />
        <div className="thumb-hill" />
        <div className="thumb-play">
          <Play size={11} fill="currentColor" />
        </div>
        <span>HD</span>
      </div>
      <strong>{title}</strong>
      <small>{meta}</small>
    </div>
  );
}

function Feature({
  number,
  icon,
  title,
  body,
}: {
  number: string;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <article className="feature-row">
      <span className="feature-number">{number}</span>
      <span className="feature-icon">{icon}</span>
      <div>
        <h3>{title}</h3>
        <p>{body}</p>
      </div>
      <ArrowRight className="feature-arrow" size={17} />
    </article>
  );
}

function DownloadsPage() {
  const platforms = [
    {
      name: "Windows",
      detail: "Windows 10 or later · 64-bit",
      format: ".exe installer",
      icon: "⊞",
      version: "v0.10.0-beta",
    },
    {
      name: "macOS",
      detail: "macOS 12 Monterey or later",
      format: ".dmg universal",
      icon: "⌘",
      version: "v0.10.0-beta",
    },
    {
      name: "Linux",
      detail: "Ubuntu 20.04+ · 64-bit",
      format: ".AppImage",
      icon: "◉",
      version: "v0.10.0-beta",
    },
  ];
  return (
    <main className="inner-page section-wrap">
      <div className="page-heading">
        <div className="eyebrow">
          <span className="eyebrow-spark">
            <ArrowDownToLine size={13} />
          </span>{" "}
          GET SET UP
        </div>
        <h1>
          Pick your
          <br />
          <span>platform.</span>
        </h1>
        <p>
          YTD Studio is free, open source, and ready to come along on your next
          watch.
        </p>
      </div>
      <div className="download-content">
        <div className="platform-list">
          {platforms.map((platform, index) => (
            <article
              className={`platform-card ${index === 0 ? "platform-featured" : ""}`}
              key={platform.name}
            >
              <div className="platform-symbol">{platform.icon}</div>
              <div className="platform-info">
                <h2>
                  {platform.name}
                  {index === 0 && (
                    <span className="recommended">RECOMMENDED</span>
                  )}
                </h2>
                <p>{platform.detail}</p>
                <div className="platform-tags">
                  <span>{platform.format}</span>
                  <span>{platform.version}</span>
                </div>
              </div>
              <a
                className="button button-dark download-button"
                href="https://github.com/micleal/yt-dlp-app/releases/latest"
                target="_blank"
                rel="noreferrer"
              >
                Download <ArrowDownToLine size={15} />
              </a>
            </article>
          ))}
        </div>
        <aside className="download-aside">
          <div className="aside-illustration">
            <div className="download-orbit orbit-one" />
            <div className="download-orbit orbit-two" />
            <div className="download-device">
              <MonitorDown size={36} strokeWidth={1.3} />
            </div>
            <span>✳</span>
          </div>
          <h3>
            One small install.
            <br />A lot more <em>“save for later.”</em>
          </h3>
          <p>
            All builds are published on GitHub. You can check the source, see
            what changed, and help shape what comes next.
          </p>
          <a
            className="aside-link"
            href="https://github.com/micleal/yt-dlp-app/releases"
            target="_blank"
            rel="noreferrer"
          >
            Browse all releases <ExternalLink size={14} />
          </a>
        </aside>
      </div>
      <div className="download-footnote">
        <ShieldCheck size={17} />
        <span>
          <strong>Made in the open.</strong> YTD Studio is free and open source.
          Installers are published from our public repository.
        </span>
      </div>
    </main>
  );
}

function ChangelogPage() {
  const releases = [
    {
      version: "0.10.0-beta",
      date: "December 2026",
      tag: "LATEST",
      title: "A fresh start for your library",
      changes: [
        "A redesigned library that makes your videos easier to browse",
        "Create collections to keep your saved videos in order",
        "A built-in player with a cleaner, calmer viewing experience",
        "Improved download controls with clearer format and quality choices",
      ],
    },
    {
      version: "0.9.0-beta",
      date: "October 2026",
      tag: "",
      title: "Downloads, in good order",
      changes: [
        "See download progress and manage your queue in one place",
        "Choose video and audio formats before you download",
        "Better handling for playlists and longer videos",
      ],
    },
    {
      version: "0.8.0-beta",
      date: "August 2026",
      tag: "",
      title: "A little more polished",
      changes: [
        "A refreshed interface across the app",
        "Remember your preferred download folder",
        "Small fixes and performance improvements",
      ],
    },
  ];
  return (
    <main className="inner-page section-wrap">
      <div className="page-heading">
        <div className="eyebrow">
          <span className="eyebrow-spark">
            <Sparkles size={13} />
          </span>{" "}
          THE STORY SO FAR
        </div>
        <h1>
          Growing, one
          <br />
          <span>good update</span> at a time.
        </h1>
        <p>
          New little things, useful fixes, and the occasional fresh coat of
          paint.
        </p>
      </div>
      <div className="release-list">
        {releases.map((release) => (
          <article className="release" key={release.version}>
            <div className="release-rail">
              <div className="release-dot" />
              <div className="release-line" />
            </div>
            <div className="release-content">
              <div className="release-meta">
                <span>YTD STUDIO {release.version}</span>
                <span className="meta-dot">·</span>
                <span>{release.date}</span>
                {release.tag && (
                  <span className="latest-tag">{release.tag}</span>
                )}
              </div>
              <h2>{release.title}</h2>
              <ul>
                {release.changes.map((change) => (
                  <li key={change}>
                    <span>
                      <Check size={12} />
                    </span>
                    {change}
                  </li>
                ))}
              </ul>
            </div>
            <a
              className="release-download"
              href="https://github.com/micleal/yt-dlp-app/releases"
              target="_blank"
              rel="noreferrer"
            >
              Release notes <ExternalLink size={13} />
            </a>
          </article>
        ))}
      </div>
      <div className="changelog-end">
        <ChevronDown size={16} /> That’s everything for now. More soon.
      </div>
    </main>
  );
}

export default App;
