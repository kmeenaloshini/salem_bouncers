//src/portals/customer/pages/GalleryPage.tsx
"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Crown,
  Grid2X2,
  Image as ImageIcon,
  Layers3,
  Search,
  Shield,
  Sparkles,
  Users,
  X,
  Zap,
} from "lucide-react";

import { DM_Sans, Space_Grotesk } from "next/font/google";

const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm" });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space" });

type GalleryImage = {
  id: number;
  title: string;
  category: string;
  url: string;
  date: string;
};

// Keep customer title handling identical to Admin Gallery:
// show only an intentionally entered title, never an uploaded file name.
const getPhotoTitle = (value: unknown, imageUrl?: string): string => {
  if (typeof value !== "string") return "";

  const title = value.trim();
  if (!title) return "";

  // Hide filename-like values even when the CDN URL has a different name.
  if (/\.(?:jpe?g|png|webp|gif|avif|heic|bmp|svg)$/i.test(title)) {
    return "";
  }

  const cleanUrl = (imageUrl || "").split("?")[0];
  const fileName = decodeURIComponent(cleanUrl.split("/").pop() || "");
  const fileNameWithoutExtension = fileName.replace(/\.[^.]+$/, "");

  const normalize = (text: string) =>
    text
      .trim()
      .toLowerCase()
      .replace(/\.[a-z0-9]{2,5}$/i, "")
      .replace(/[\s_-]+/g, "");

  // If the saved title is just the image file name, do not show it.
  return fileName && normalize(title) === normalize(fileNameWithoutExtension)
    ? ""
    : title;
};

function CountUp({ value }: { value: number }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const start = performance.now();
    let frame = 0;

    const animate = (now: number) => {
      const progress = Math.min((now - start) / 900, 1);
      const eased = 1 - Math.pow(1 - progress, 4);
      setCount(Math.round(value * eased));

      if (progress < 1) frame = requestAnimationFrame(animate);
    };

    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{String(count).padStart(2, "0")}</>;
}

export default function GalleryPage() {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("All");
  const [search, setSearch] = useState("");
  const [activeImage, setActiveImage] = useState<GalleryImage | null>(null);

  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  const [mousePosition, setMousePosition] = useState({ x: 50, y: 30 });

  // Advanced 3D tilt & parallax state for Featured Card
  const heroCardRef = useRef<HTMLDivElement | null>(null);
  const [heroTilt, setHeroTilt] = useState({
    rx: 0,
    ry: 1.5,
    px: 0,
    py: 0,
    gx: 50,
    gy: 50,
    hovering: false,
  });

  const divisionTouchX = useRef<number | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (message: string, type: "success" | "error" = "success") => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
      setToast({ message, type });
      toastTimer.current = setTimeout(() => setToast(null), 3500);
    },
    []
  );

  const fetchImages = useCallback(async () => {
    try {
      setLoading(true);

      const response = await fetch("/api/admin/gallery?view=customer", {
        cache: "no-store",
      });

      if (!response.ok) throw new Error("Unable to load gallery");

      const data = await response.json();
      const rawUploadedImages: GalleryImage[] = Array.isArray(data)
        ? data
        : data.images || [];
      const uploadedImages = rawUploadedImages.map((image) => ({
        ...image,
        title: getPhotoTitle(image.title, image.url),
      }));
      const customerCategories: { id: number; name: string }[] = Array.isArray(data.categories)
        ? data.categories
        : [];
      const categoryNames = customerCategories.map((item) => item.name);
      setCategories(categoryNames);
      setActiveCategory((current) =>
        current === "All" || categoryNames.includes(current) ? current : "All"
      );

      setImages(uploadedImages);
    } catch (error) {
      console.error(error);
      showToast("Unable to load gallery images", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchImages();
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [fetchImages]);

  const categoryOptions = useMemo(() => ["All", ...categories], [categories]);

  const filteredImages = useMemo(() => {
    const term = search.toLowerCase().trim();

    return images.filter((image) => {
      const categoryMatch =
        activeCategory === "All" || image.category === activeCategory;

      const searchMatch =
        !term ||
        (image.title || "").toLowerCase().includes(term) ||
        image.category.toLowerCase().includes(term);

      return categoryMatch && searchMatch;
    });
  }, [images, activeCategory, search]);

  const uploadedCount = images.filter((item) => item.id > 0).length;

  const featuredImage: GalleryImage = {
    id: -999,
    title: "",
    category: "SALEM BOUNCERS",
    url: "/images/gallery/featured-bouncers.png",
    date: "",
  };

  const categoryCount = (category: string) =>
    category === "All"
      ? images.length
      : images.filter((item) => item.category === category).length;

  const activeDivisionIndex = Math.max(0, categoryOptions.indexOf(activeCategory));

  const moveDivision = (direction: -1 | 1) => {
    const nextIndex =
      (activeDivisionIndex + direction + categoryOptions.length) % categoryOptions.length;
    setActiveCategory(categoryOptions[nextIndex]);
  };

  const pickDivision = (category: string) => {
    setActiveCategory(category);
  };

  const divisionIcons: Record<string, typeof Camera> = {
    All: Grid2X2,
    "Event Security": Shield,
    "VIP Protection": Crown,
    "Crowd Control": Users,
    "Corporate Security": Layers3,
    "Our Team": Users,
    "Other Events": Sparkles,
  };

  const divisionCover = (category: string) => {
    if (category === "All") return images[0]?.url || "";
    return images.find((item) => item.category === category)?.url || "";
  };

  const moveViewer = useCallback(
    (direction: number) => {
      if (!activeImage || !filteredImages.length) return;

      const index = filteredImages.findIndex((item) => item.id === activeImage.id);
      if (index < 0) return;

      const next = (index + direction + filteredImages.length) % filteredImages.length;
      setActiveImage(filteredImages[next]);
    },
    [activeImage, filteredImages]
  );

  useEffect(() => {
    if (!activeImage) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveImage(null);
      if (event.key === "ArrowRight") moveViewer(1);
      if (event.key === "ArrowLeft") moveViewer(-1);
    };

    // Lock page scroll while the viewer is open so the viewer always fits the screen
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [activeImage, moveViewer]);

  const handleHeroPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch" || !heroCardRef.current) return;
    const rect = heroCardRef.current.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;

    setHeroTilt({
      rx: (0.5 - y) * 12,
      ry: (x - 0.5) * 14,
      px: (0.5 - x) * 18,
      py: (0.5 - y) * 14,
      gx: x * 100,
      gy: y * 100,
      hovering: true,
    });
  };

  const handleHeroPointerLeave = () => {
    setHeroTilt({
      rx: 0,
      ry: 1.5,
      px: 0,
      py: 0,
      gx: 50,
      gy: 50,
      hovering: false,
    });
  };

  return (
    <main
      className={`${dmSans.variable} ${spaceGrotesk.variable} gallery-page`}
      onMouseMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setMousePosition({
          x: ((event.clientX - rect.left) / rect.width) * 100,
          y: ((event.clientY - rect.top) / rect.height) * 100,
        });
      }}
      style={
        {
          "--mouse-x": `${mousePosition.x}%`,
          "--mouse-y": `${mousePosition.y}%`,
        } as React.CSSProperties
      }
    >
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />
      <div className="cursor-glow" />

      <header className="gallery-header">
        <div className="brand-mark">
          <div className="brand-icon"><Shield size={23} /></div>
          <div>
            <span className="brand-name">SALEM BOUNCERS</span>
            <span className="brand-subtitle">CUSTOMER GALLERY</span>
          </div>
        </div>

        <div className="header-right">
          <div className="live-indicator"><span /> VIEW-ONLY GALLERY</div>
        </div>
      </header>

      <section className="hero-section">
        <div className="hero-copy">
          <div className="eyebrow"><Sparkles size={15} /> VISUAL EXPERIENCE <span /></div>
          <h1>Moments that<br /><em>make an impact.</em></h1>
          <p>
            A collection of our finest events, professional security
            operations, dedicated people and unforgettable moments.
          </p>

          <div className="hero-actions">
            <div className="hero-note"><Zap size={16} /> Every moment tells a story</div>
          </div>

          <div className="hero-index"><b>01</b><span /> GALLERY / COLLECTION</div>
        </div>

        {/* ADVANCED ANIMATED FEATURED GALLERY */}
        <div
          className="hero-visual"
          onPointerMove={handleHeroPointerMove}
          onPointerLeave={handleHeroPointerLeave}
        >
          <div
            ref={heroCardRef}
            className={`hero-image-frame ${heroTilt.hovering ? "is-hovering" : ""}`}
            style={
              {
                "--hero-rx": `${heroTilt.rx}deg`,
                "--hero-ry": `${heroTilt.ry}deg`,
                "--hero-px": `${heroTilt.px}px`,
                "--hero-py": `${heroTilt.py}px`,
                "--hero-gx": `${heroTilt.gx}%`,
                "--hero-gy": `${heroTilt.gy}%`,
              } as React.CSSProperties
            }
          >
            <div className="hero-border-glow" />
            <div className="hero-image-inner">
              <img
                src="/images/gallery/featured-bouncers.png"
                alt="Salem Bouncers Featured Image"
              />
            </div>

            <div className="hero-sheen" />
            <div className="hero-glare" />
            <div className="hero-shade" />


            {featuredImage && (
              <div className="hero-bottom">
                <div className="hero-bottom-meta">
                  <small>{featuredImage.category}</small>
                  {featuredImage.title && <h3>{featuredImage.title}</h3>}
                </div>
                <button
                  onClick={() => setActiveImage(featuredImage)}
                  aria-label="Open featured image"
                >
                  <ArrowUpRight size={22} />
                </button>
              </div>
            )}
          </div>

          <div
            className="floating-sticker"
            style={
              {
                "--sticker-x": `${heroTilt.px * -0.9}px`,
                "--sticker-y": `${heroTilt.py * -0.9}px`,
              } as React.CSSProperties
            }
          >
            <div><Crown size={20} /></div>
            <section><b>PROFESSIONAL</b><span>IN EVERY FRAME</span></section>
          </div>

          <div className="visual-watermark">SB.</div>
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
        </div>
      </section>

      <section className="stats-section">
        {[
          { label: "TOTAL PHOTOS", value: images.length, icon: Grid2X2 },
          { label: "ADMIN-ADDED PHOTOS", value: uploadedCount, icon: CloudUpload },
          { label: "CATEGORIES", value: Math.max(0, categoryOptions.length - 1), icon: Layers3 },
        ].map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div className="stat-card" key={stat.label} style={{ animationDelay: `${index * 100}ms` }}>
              <div className="stat-icon"><Icon size={21} /></div>
              <div><span>{stat.label}</span><strong><CountUp value={stat.value} /></strong></div>
              <ArrowUpRight className="stat-arrow" size={19} />
            </div>
          );
        })}

        <div className="stat-card stat-special">
          <div className="stat-icon dark"><Users size={21} /></div>
          <div><span>OUR COLLECTION</span><strong>SB 2026</strong></div>
          <Sparkles className="stat-arrow" size={19} />
        </div>
      </section>

      <section className="collection-section">
        <div className="section-heading">
          <div>
            <div className="section-eyebrow"><span /> CURATED MOMENTS</div>
            <h2>Explore the <em>gallery.</em></h2>
            <p>Discover the people, passion and professionalism behind every operation.</p>
          </div>
          <div className="collection-count">
            <strong>{String(filteredImages.length).padStart(2, "0")}</strong>
            <span>IMAGES FOUND</span>
          </div>
        </div>

        <section className="division-explorer" aria-label="Choose a gallery division">
          <div className="division-heading">
            <div>
              <div className="section-eyebrow"><span /> EXPLORE BY CATEGORY</div>
              <h3>Pick a <em>division.</em></h3>
              <p>Move through our collections and choose what you want to explore.</p>
            </div>
            <div className="division-counter">
              <strong>{String(activeDivisionIndex + 1).padStart(2, "0")}</strong>
              <span>/ {String(categoryOptions.length).padStart(2, "0")}</span>
            </div>
          </div>

          <div
            className="division-stage"
            onTouchStart={(event) => { divisionTouchX.current = event.touches[0]?.clientX ?? null; }}
            onTouchEnd={(event) => {
              if (divisionTouchX.current === null) return;
              const delta = event.changedTouches[0].clientX - divisionTouchX.current;
              if (Math.abs(delta) > 45) moveDivision(delta < 0 ? 1 : -1);
              divisionTouchX.current = null;
            }}
          >
            {categoryOptions.map((category, index) => {
              let offset = index - activeDivisionIndex;
              if (offset > categoryOptions.length / 2) offset -= categoryOptions.length;
              if (offset < -categoryOptions.length / 2) offset += categoryOptions.length;
              const visible = Math.abs(offset) <= 2;
              const Icon = divisionIcons[category] || Camera;
              const isActive = category === activeCategory;
              return (
                <button
                  key={category}
                  type="button"
                  className={`division-card ${isActive ? "active" : ""}`}
                  style={{
                    "--division-offset": offset,
                    "--division-scale": offset === 0 ? 1 : Math.abs(offset) === 1 ? 0.84 : 0.68,
                    zIndex: 10 - Math.abs(offset),
                    opacity: visible ? 1 : 0,
                    visibility: visible ? "visible" : "hidden",
                    pointerEvents: visible ? "auto" : "none",
                  } as React.CSSProperties}
                  onClick={() => pickDivision(category)}
                  aria-pressed={isActive}
                  tabIndex={visible ? 0 : -1}
                >
                  {divisionCover(category) ? (
                    <img src={divisionCover(category)} alt="" loading="lazy" />
                  ) : (
                    <span className="division-card-empty"><Icon size={34} /></span>
                  )}
                  <span className="division-card-shade" />
                  <span className="division-card-top"><Icon size={19} /><b>{String(index + 1).padStart(2, "0")}</b></span>
                  <span className="division-card-copy">
                    <small>SALEM BOUNCERS / COLLECTION</small>
                    <strong>{category === "All" ? "All moments" : category}</strong>
                    <em>{categoryCount(category)} {categoryCount(category) === 1 ? "photo" : "photos"}</em>
                  </span>
                  <span className="division-card-open"><ArrowUpRight size={19} /></span>
                </button>
              );
            })}
          </div>

          <div className="division-controls">
            <button type="button" className="division-arrow" onClick={() => moveDivision(-1)} aria-label="Previous division"><ChevronLeft size={20} /></button>
            <div className="division-dots">
              {categoryOptions.map((category, index) => (
                <button key={category} type="button" className={index === activeDivisionIndex ? "active" : ""} onClick={() => pickDivision(category)} aria-label={`Go to ${category}`} />
              ))}
            </div>
            <button type="button" className="division-arrow" onClick={() => moveDivision(1)} aria-label="Next division"><ChevronRight size={20} /></button>
          </div>

          <div className="division-picker">
            {categoryOptions.map((category) => {
              const Icon = divisionIcons[category] || Camera;
              return (
                <button key={category} type="button" className={`division-pill ${activeCategory === category ? "active" : ""}`} onClick={() => pickDivision(category)} aria-pressed={activeCategory === category}>
                  <span className="division-pill-icon"><Icon size={16} /></span>
                  <span className="division-pill-name">{category === "All" ? "All moments" : category}</span>
                  <span className="division-pill-count">{String(categoryCount(category)).padStart(2, "0")}</span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="gallery-toolbar">
          <div className="toolbar-label">SHOWING <strong>{activeCategory === "All" ? "ALL COLLECTIONS" : activeCategory.toUpperCase()}</strong></div>

          <div className="search-box">
            <Search size={17} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search images..."
            />
            {search && <button onClick={() => setSearch("")}><X size={15} /></button>}
          </div>
        </div>

        {loading ? (
          <div className="masonry-grid">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className={`skeleton skeleton-${index % 3}`} />
            ))}
          </div>
        ) : filteredImages.length === 0 ? (
          <div className="empty-state">
            <div><ImageIcon size={35} /></div>
            <h3>No images found</h3>
            <p>Try another category or upload new photos to your gallery.</p>
            <button className="primary-button" onClick={() => {
              setSearch("");
              setActiveCategory("All");
            }}>
              Clear filters <ArrowRight size={17} />
            </button>
          </div>
        ) : (
          <div className="masonry-grid">
            {filteredImages.map((image, index) => (
              <article
                key={image.id}
                className={`gallery-card card-${index % 6}`}
                style={{ "--card-index": index } as React.CSSProperties}
                onPointerMove={(event) => {
                  if (event.pointerType === "touch") return;
                  const rect = event.currentTarget.getBoundingClientRect();
                  const x = (event.clientX - rect.left) / rect.width;
                  const y = (event.clientY - rect.top) / rect.height;
                  event.currentTarget.style.setProperty("--rx", `${(0.5 - y) * 7}deg`);
                  event.currentTarget.style.setProperty("--ry", `${(x - 0.5) * 7}deg`);
                }}
                onPointerLeave={(event) => {
                  event.currentTarget.style.setProperty("--rx", "0deg");
                  event.currentTarget.style.setProperty("--ry", "0deg");
                }}
              >
                <button className="image-open" onClick={() => setActiveImage(image)}>
                  <img src={image.url} alt={image.title || image.category} loading="lazy" />
                  <div className="card-shade" />
                  <div className="card-top">
                    <span>{image.category}</span>
                    <b>{String(index + 1).padStart(2, "0")}</b>
                  </div>
                  <div className="card-bottom">
                    <i><ArrowUpRight size={19} /></i>
                  </div>
                </button>

                <div className="card-line" />
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="bottom-banner">
        <div className="banner-orb" />
        <div className="banner-content">
          <span>SALEM BOUNCERS COLLECTION</span>
          <h2>Moments worth<br /><em>remembering.</em></h2>
          <p>Explore our latest events, professional security operations and team moments.</p>
        </div>
        <Sparkles className="banner-sparkle" size={100} />
      </section>

      <footer className="gallery-footer">
        <div><Shield size={18} /> SALEM BOUNCERS</div>
        <span>PROFESSIONAL SECURITY · TRUST · COMMITMENT</span>
        <span>© 2026 SALEM BOUNCERS</span>
      </footer>

      {activeImage && (
        <div
          className="viewer-backdrop"
          onClick={() => setActiveImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Image viewer"
        >
          <div className="viewer-content" onClick={(event) => event.stopPropagation()}>
            <div className="viewer-topbar">
              <div className="viewer-title">
                <span>{activeImage.category}</span>
                {activeImage.title && <h3>{activeImage.title}</h3>}
              </div>
              <button
                className="viewer-close"
                onClick={() => setActiveImage(null)}
                aria-label="Close image viewer"
              >
                <X size={23} />
              </button>
            </div>

            <div className="viewer-image-wrap">
              <button className="viewer-arrow viewer-prev" onClick={() => moveViewer(-1)} aria-label="Previous image"><ChevronLeft size={27} /></button>
              <img src={activeImage.url} alt={activeImage.title || activeImage.category} />
              <button className="viewer-arrow viewer-next" onClick={() => moveViewer(1)} aria-label="Next image"><ChevronRight size={27} /></button>
            </div>

            <div className="viewer-footer">
              <span>
                {Math.max(1, filteredImages.findIndex((item) => item.id === activeImage.id) + 1)} / {Math.max(1, filteredImages.length)}
              </span>
              <span>SALEM BOUNCERS GALLERY</span>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`toast ${toast.type}`}>
          <span>{toast.type === "success" ? <Check size={17} /> : <X size={17} />}</span>
          {toast.message}
        </div>
      )}

      <style jsx global>{`
        :root {
          --yellow: #f5cc28;
          --yellow-soft: #fff2b0;
          --ink: #292b2c;
          --muted: #777a7b;
          --paper: #f1f1ed;
          --white: #fff;
        }

        * { box-sizing: border-box; }
        body { margin: 0; background: var(--paper); }
        button, input, select { font: inherit; }
        button { cursor: pointer; }
        button:disabled { cursor: not-allowed; opacity: .6; }

        .gallery-page {
          min-height: 100vh;
          position: relative;
          isolation: isolate;
          overflow: hidden;
          padding: 0 5.5%;
          color: var(--ink);
          background:
            radial-gradient(circle at 80% 8%, rgba(245,204,40,.15), transparent 25%),
            radial-gradient(circle at 8% 55%, rgba(255,255,255,.8), transparent 30%),
            #f1f1ed;
          font-family: var(--font-dm), sans-serif;
        }

        .cursor-glow {
          position: absolute;
          z-index: -1;
          pointer-events: none;
          inset: 0;
          opacity: .65;
          background: radial-gradient(450px circle at var(--mouse-x) var(--mouse-y), rgba(245,204,40,.12), transparent 70%);
        }

        .ambient {
          position: absolute;
          z-index: -2;
          border-radius: 50%;
          pointer-events: none;
          filter: blur(3px);
          animation: ambientFloat 12s ease-in-out infinite alternate;
        }

        .ambient-one {
          width: 350px;
          height: 350px;
          top: 350px;
          right: -200px;
          background: rgba(245,204,40,.12);
        }

        .ambient-two {
          width: 280px;
          height: 280px;
          top: 1250px;
          left: -180px;
          background: rgba(180,180,170,.17);
          animation-delay: -5s;
        }

        .gallery-header {
          min-height: 80px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          position: relative;
          z-index: 2;
        }

        .brand-mark { display: flex; align-items: center; gap: 12px; }
        .brand-icon {
          width: 44px;
          height: 44px;
          border-radius: 14px;
          display: grid;
          place-items: center;
          background: var(--yellow);
          color: #252525;
          box-shadow: 0 8px 22px rgba(245,204,40,.28);
          animation: iconFloat 4s ease-in-out infinite;
        }

        .brand-name, .brand-subtitle { display: block; }
        .brand-name {
          font-family: var(--font-space), sans-serif;
          font-size: 14px;
          font-weight: 800;
          letter-spacing: 1.3px;
        }
        .brand-subtitle {
          margin-top: 4px;
          font-size: 9px;
          font-weight: 800;
          letter-spacing: 2px;
          color: #92938d;
        }

        .header-right { display: flex; align-items: center; gap: 25px; }
        .live-indicator {
          display: flex;
          align-items: center;
          gap: 9px;
          color: #777a75;
          font-size: 10px;
          font-weight: 900;
          letter-spacing: 1.4px;
        }
        .live-indicator span {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #8eb66c;
          box-shadow: 0 0 0 5px rgba(142,182,108,.15);
          animation: pulse 2s infinite;
        }

        .primary-button {
          min-height: 45px;
          padding: 0 17px;
          border: 0;
          border-radius: 12px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          color: #242424;
          background: var(--yellow);
          font-size: 11px;
          font-weight: 900;
          transition: .3s cubic-bezier(.2,.8,.2,1);
        }
        .primary-button:hover {
          transform: translateY(-4px);
          box-shadow: 0 12px 25px rgba(220,183,35,.28);
        }

        /* Reduced top spacing above the featured image */
        .hero-section {
          display: grid;
          grid-template-columns: .95fr 1.05fr;
          align-items: center;
          gap: 7%;
          padding: 20px 0 65px;
        }
        .hero-copy { animation: revealUp .9s both; }
        .eyebrow, .section-eyebrow {
          display: flex;
          align-items: center;
          gap: 10px;
          color: #a18a24;
          font-size: 10px;
          font-weight: 900;
          letter-spacing: 2.5px;
        }
        .eyebrow > span {
          width: 38px;
          height: 1px;
          background: #d8bd39;
        }
        .hero-copy h1 {
          margin: 25px 0 20px;
          font-family: var(--font-space), sans-serif;
          font-size: clamp(45px,5.6vw,78px);
          line-height: 1.03;
          letter-spacing: -4px;
          font-weight: 800;
        }
        .hero-copy h1 em {
          position: relative;
          z-index: 1;
          font-style: normal;
        }
        .hero-copy h1 em::after {
          content: "";
          position: absolute;
          z-index: -1;
          left: 0;
          bottom: 5px;
          width: 100%;
          height: 13px;
          background: var(--yellow);
          opacity: .8;
          transform: rotate(-1deg);
        }
        .hero-copy > p {
          max-width: 440px;
          color: #777a7b;
          font-size: 14px;
          line-height: 1.9;
        }
        .hero-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 22px; margin-top: 31px; }
        .hero-note { display: flex; align-items: center; gap: 9px; color: #858781; font-size: 11px; font-weight: 700; }
        .hero-note svg { color: #a58a1d; }
        .hero-index { margin-top: 55px; display: flex; align-items: center; gap: 12px; color: #a1a29c; font-size: 9px; font-weight: 900; letter-spacing: 2px; }
        .hero-index b { color: #333; font-family: var(--font-space); font-size: 15px; }
        .hero-index span { width: 42px; height: 1px; background: #c8c8c0; }

        /* ADVANCED FEATURED GALLERY STYLES */
        .hero-visual {
          min-width: 0;
          position: relative;
          perspective: 1400px;
          animation: revealUp 1s .15s both;
        }
        .hero-image-frame {
          height: 440px;
          position: relative;
          overflow: hidden;
          border-radius: 27px;
          background: #1f201e;
          box-shadow: 0 32px 75px rgba(25,25,20,.22), 0 0 0 1px rgba(245,204,40,.22);
          transform-style: preserve-3d;
          transform: rotateX(var(--hero-rx, 0deg)) rotateY(var(--hero-ry, 1.5deg)) rotate(1.1deg);
          transition: transform .45s cubic-bezier(.16,1,.3,1), box-shadow .45s ease;
          will-change: transform;
        }
        .hero-image-frame.is-hovering {
          transition: transform .12s ease-out, box-shadow .35s ease;
          box-shadow:
            0 40px 95px rgba(20,20,16,.32),
            0 0 40px rgba(245,204,40,.18),
            0 0 0 1.5px rgba(245,204,40,.55);
        }
        .hero-border-glow {
          position: absolute;
          inset: -2px;
          z-index: 4;
          border-radius: 29px;
          pointer-events: none;
          padding: 2px;
          background: linear-gradient(
            125deg,
            rgba(245,204,40,.9),
            transparent 35%,
            rgba(255,255,255,.55) 50%,
            transparent 65%,
            rgba(245,204,40,.85)
          );
          -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
          opacity: .55;
          animation: borderPulse 4.5s ease-in-out infinite alternate;
        }
        .hero-image-inner {
          position: absolute;
          inset: -22px;
          transform: translate3d(var(--hero-px, 0px), var(--hero-py, 0px), 0);
          transition: transform .25s ease-out;
          will-change: transform;
        }
        .hero-image-inner > img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          animation: kenBurns 18s ease-in-out infinite alternate;
          transition: filter .5s ease;
        }
        .hero-image-frame.is-hovering .hero-image-inner > img {
          filter: contrast(1.06) saturate(1.12);
        }
        .hero-sheen {
          position: absolute;
          inset: 0;
          z-index: 2;
          pointer-events: none;
          background: linear-gradient(
            110deg,
            transparent 25%,
            rgba(255,255,255,.22) 48%,
            rgba(245,204,40,.14) 52%,
            transparent 75%
          );
          transform: translateX(-140%);
          animation: sheenSweep 6.5s cubic-bezier(.4,0,.2,1) infinite;
        }
        .hero-glare {
          position: absolute;
          inset: 0;
          z-index: 2;
          pointer-events: none;
          opacity: 0;
          background: radial-gradient(
            420px circle at var(--hero-gx, 50%) var(--hero-gy, 50%),
            rgba(255,244,180,.28),
            transparent 65%
          );
          transition: opacity .35s ease;
        }
        .hero-image-frame.is-hovering .hero-glare {
          opacity: 1;
        }
        .hero-shade {
          position: absolute;
          inset: 0;
          z-index: 1;
          background: linear-gradient(180deg, rgba(0,0,0,.25), transparent 36%, rgba(0,0,0,.78));
        }
        .hero-top {
          position: absolute;
          z-index: 5;
          top: 22px;
          left: 23px;
          right: 23px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          color: white;
          font-size: 9px;
          font-weight: 900;
          letter-spacing: 1px;
        }
        .featured-badge {
          display: flex;
          align-items: center;
          gap: 7px;
          padding: 9px 13px;
          border-radius: 30px;
          color: #20201c;
          background: var(--yellow);
          box-shadow: 0 8px 20px rgba(245,204,40,.35);
          animation: badgeFloat 3.5s ease-in-out infinite;
        }
        .badge-sparkle {
          animation: twinkle 2.4s ease-in-out infinite;
        }
        .featured-counter {
          padding: 7px 11px;
          border-radius: 20px;
          background: rgba(0,0,0,.42);
          backdrop-filter: blur(10px);
          border: 1px solid rgba(255,255,255,.18);
          letter-spacing: 1.4px;
        }
        .hero-bottom {
          position: absolute;
          z-index: 5;
          left: 28px;
          right: 28px;
          bottom: 27px;
          display: flex;
          align-items: end;
          justify-content: space-between;
          color: white;
        }
        .hero-bottom-meta small {
          display: inline-block;
          color: var(--yellow);
          font-size: 10px;
          font-weight: 900;
          letter-spacing: 1.8px;
          text-transform: uppercase;
          text-shadow: 0 2px 10px rgba(0,0,0,.45);
        }
        .hero-bottom h3 {
          margin: 8px 0 0;
          font-family: var(--font-space);
          font-size: 25px;
        }
        .hero-bottom button {
          width: 50px;
          height: 50px;
          border: 0;
          border-radius: 50%;
          display: grid;
          place-items: center;
          color: #1e1f1c;
          background: var(--yellow);
          box-shadow: 0 10px 26px rgba(245,204,40,.4);
          transition: transform .35s cubic-bezier(.2,.8,.2,1), box-shadow .35s ease;
        }
        .hero-bottom button:hover {
          transform: rotate(45deg) scale(1.12);
          box-shadow: 0 14px 32px rgba(245,204,40,.6);
        }
        .floating-sticker {
          position: absolute;
          z-index: 6;
          left: -35px;
          bottom: 50px;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 14px 18px;
          border: 1px solid rgba(255,255,255,.7);
          border-radius: 15px;
          background: rgba(255,255,255,.92);
          backdrop-filter: blur(18px);
          box-shadow: 0 18px 42px rgba(0,0,0,.14);
          transform: translate3d(var(--sticker-x, 0px), var(--sticker-y, 0px), 30px);
          transition: transform .2s ease-out;
          animation: float 4.2s ease-in-out infinite;
        }
        .floating-sticker > div {
          width: 39px;
          height: 39px;
          border-radius: 11px;
          display: grid;
          place-items: center;
          color: #8e7618;
          background: var(--yellow-soft);
        }
        .floating-sticker b, .floating-sticker span { display: block; }
        .floating-sticker b { font-size: 10px; letter-spacing: 1px; }
        .floating-sticker span { margin-top: 4px; color: #969790; font-size: 8px; letter-spacing: 1.2px; }
        .visual-watermark { position: absolute; z-index: -1; right: -25px; bottom: -53px; color: rgba(40,40,35,.06); font-family: var(--font-space); font-size: 115px; font-weight: 800; }
        .orbit { position: absolute; z-index: -1; border: 1px solid rgba(205,174,43,.35); border-radius: 50%; pointer-events: none; }
        .orbit-one { width: 108px; height: 108px; top: -35px; right: -28px; animation: orbit 18s linear infinite; }
        .orbit-two { width: 58px; height: 58px; top: -13px; right: -4px; border-style: dashed; animation: orbit 12s linear infinite reverse; }

        .stats-section { display: grid; grid-template-columns: repeat(4,1fr); gap: 15px; margin-bottom: 110px; }
        .stat-card {
          min-height: 112px;
          padding: 19px;
          border: 1px solid rgba(225,225,217,.9);
          border-radius: 17px;
          display: flex;
          align-items: center;
          gap: 14px;
          background: rgba(255,255,255,.76);
          backdrop-filter: blur(12px);
          box-shadow: 0 8px 25px rgba(30,30,25,.025);
          animation: revealUp .7s both;
          transition: .35s;
        }
        .stat-card:hover { transform: translateY(-6px); border-color: #e5d37b; box-shadow: 0 18px 35px rgba(30,30,25,.07); }
        .stat-icon { width: 44px; height: 44px; flex-shrink: 0; border-radius: 13px; display: grid; place-items: center; color: #705b10; background: #fff2b5; }
        .stat-icon.dark { color: var(--yellow); background: #343636; }
        .stat-card span { display: block; color: #92938d; font-size: 9px; font-weight: 900; letter-spacing: 1px; }
        .stat-card strong { display: block; margin-top: 8px; font-family: var(--font-space); font-size: 25px; font-weight: 800; }
        .stat-arrow { margin-left: auto; color: #c4c4bc; }
        .stat-special { border-color: #e8d36f; background: #fff9df; }

        .collection-section { padding-bottom: 100px; }
        .section-heading { display: flex; align-items: end; justify-content: space-between; gap: 25px; margin-bottom: 35px; }
        .section-eyebrow span { width: 8px; height: 8px; border-radius: 50%; background: var(--yellow); }
        .section-heading h2 { margin: 14px 0 9px; font-family: var(--font-space); font-size: clamp(33px,4vw,50px); line-height: 1.1; letter-spacing: -2px; }
        .section-heading h2 em { color: #b39719; font-style: normal; }
        .section-heading p { margin: 0; color: #858780; font-size: 13px; line-height: 1.7; }
        .collection-count { display: flex; flex-direction: column; align-items: end; gap: 4px; }
        .collection-count strong { font-family: var(--font-space); font-size: 35px; }
        .collection-count span { color: #92938d; font-size: 9px; font-weight: 900; letter-spacing: 1.4px; }

        .division-explorer { position: relative; margin: 42px 0 34px; padding: 34px 30px 28px; overflow: hidden; border: 1px solid rgba(220,190,75,.3); border-radius: 25px; background: radial-gradient(circle at 50% 45%,rgba(255,226,105,.16),transparent 42%),linear-gradient(135deg,#fff 0%,#f3f2ec 55%,#fff9df 100%); box-shadow: 0 18px 55px rgba(32,32,27,.055); }
        .division-explorer:before { content: ""; position: absolute; width: 420px; height: 420px; border: 1px solid rgba(209,177,52,.14); border-radius: 50%; left: 50%; top: 48%; transform: translate(-50%,-50%); pointer-events: none; }
        .division-heading { position: relative; z-index: 2; display: flex; justify-content: space-between; align-items: end; gap: 20px; max-width: 1180px; margin: 0 auto 10px; }
        .division-heading h3 { margin: 11px 0 7px; font: 800 clamp(30px,4vw,45px)/1 var(--font-space); letter-spacing: -2px; color: #282a27; }
        .division-heading h3 em { color: #b39719; font-style: normal; }
        .division-heading p { margin: 0; color: #888981; font-size: 12px; }
        .division-counter { display: flex; align-items: baseline; gap: 5px; padding-bottom: 5px; color: #a4a49a; font: 700 12px var(--font-space); }
        .division-counter strong { color: #292b27; font-size: 29px; }
        .division-stage { position: relative; z-index: 1; height: 340px; max-width: 1050px; margin: 0 auto; perspective: 1200px; touch-action: pan-y; }
        .division-card { width: min(330px,38vw); height: 285px; position: absolute; left: 50%; top: 22px; padding: 0; overflow: hidden; border: 1px solid rgba(255,255,255,.55); border-radius: 20px; color: white; text-align: left; background: #292b27; box-shadow: 0 20px 42px rgba(30,30,25,.2); transform: translateX(calc(-50% + var(--division-offset) * 205px)) scale(var(--division-scale)) rotateY(calc(var(--division-offset) * -11deg)); transform-origin: center center; transition: transform .75s cubic-bezier(.2,.8,.2,1),opacity .55s,filter .55s,box-shadow .55s; cursor: pointer; }
        .division-card img { width: 100%; height: 100%; position: absolute; inset: 0; object-fit: cover; transition: transform 1s cubic-bezier(.2,.8,.2,1),filter .6s; }
        .division-card-empty { position: absolute; inset: 0; display: grid; place-items: center; color: rgba(255,223,101,.72); background: linear-gradient(145deg,#34362f,#20221e); }
        .division-card:hover img,.division-card.active img { transform: scale(1.09); }
        .division-card.active { border: 2px solid #f3d34d; box-shadow: 0 0 0 5px rgba(243,211,77,.16),0 25px 65px rgba(32,30,17,.27); filter: saturate(1.12); }
        .division-card-shade { position: absolute; inset: 0; background: linear-gradient(180deg,rgba(0,0,0,.36),transparent 35%,rgba(0,0,0,.82)); }
        .division-card-top { position: absolute; top: 17px; left: 17px; right: 17px; display: flex; justify-content: space-between; align-items: center; color: #ffdf65; }
        .division-card-top b { color: rgba(255,255,255,.78); font: 700 11px var(--font-space); letter-spacing: 1px; }
        .division-card-copy { position: absolute; left: 20px; right: 55px; bottom: 20px; display: flex; flex-direction: column; gap: 7px; }
        .division-card-copy small { color: rgba(255,255,255,.64); font-size: 8px; font-weight: 900; letter-spacing: 1.4px; }
        .division-card-copy strong { font: 800 21px/1.15 var(--font-space); }
        .division-card-copy em { color: #ffdf65; font-size: 10px; font-style: normal; font-weight: 800; }
        .division-card-open { width: 37px; height: 37px; position: absolute; right: 17px; bottom: 20px; display: grid; place-items: center; border-radius: 50%; color: #272821; background: #f5d64e; transition: transform .35s; }
        .division-card.active .division-card-open { transform: rotate(45deg); }
        .division-controls { position: relative; z-index: 3; display: flex; align-items: center; justify-content: center; gap: 20px; margin: -1px auto 23px; }
        .division-arrow { width: 39px; height: 39px; display: grid; place-items: center; border: 1px solid #dedbd0; border-radius: 50%; color: #383a34; background: #fff; transition: .25s; }
        .division-arrow:hover { color: #25251f; border-color: #e5c83e; background: #ffe36a; transform: scale(1.08); }
        .division-dots { display: flex; align-items: center; gap: 7px; }
        .division-dots button { width: 7px; height: 7px; padding: 0; border: 0; border-radius: 20px; background: #cfcec5; transition: .35s; }
        .division-dots button.active { width: 25px; background: #d8b92e; box-shadow: 0 0 12px rgba(216,185,46,.4); }
        .division-picker { position: relative; z-index: 3; display: flex; justify-content: center; flex-wrap: wrap; gap: 9px; max-width: 1050px; margin: 0 auto; }
        .division-pill { min-height: 42px; display: flex; align-items: center; gap: 9px; padding: 0 13px; border: 1px solid #e2e0d6; border-radius: 12px; color: #6d6e67; background: rgba(255,255,255,.8); transition: transform .3s,border-color .3s,background .3s,box-shadow .3s; }
        .division-pill:hover { transform: translateY(-3px); border-color: #d8bd42; }
        .division-pill.active { border-color: #e4c642; color: #292a25; background: #ffe477; box-shadow: 0 7px 20px rgba(216,185,46,.2); }
        .division-pill-icon { display: grid; place-items: center; color: #a18a2d; }
        .division-pill-name { font-size: 10px; font-weight: 900; }
        .division-pill-count { color: #a0a096; font-size: 9px; font-weight: 800; }
        .division-pill.active .division-pill-count { color: #6e5c18; }
        .gallery-toolbar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 17px; margin-bottom: 30px; }
        .toolbar-label { color: #a0a097; font-size: 9px; font-weight: 900; letter-spacing: 1.4px; }
        .toolbar-label strong { margin-left: 7px; color: #484a43; }
        .search-box { width: 230px; height: 41px; padding: 0 12px; border: 1px solid #e3e3dd; border-radius: 10px; display: flex; align-items: center; gap: 9px; color: #9a9b95; background: rgba(255,255,255,.9); transition: .25s; }
        .search-box:focus-within { border-color: #d9bb3a; box-shadow: 0 0 0 4px rgba(245,204,40,.13); }
        .search-box input { width: 100%; min-width: 0; border: 0; outline: 0; color: #333; background: transparent; font-size: 11px; }
        .search-box button { border: 0; padding: 0; display: grid; place-items: center; color: #888; background: transparent; }

        .masonry-grid { display: grid; grid-template-columns: repeat(3,minmax(0,1fr)); grid-auto-rows: 125px; gap: 18px; perspective: 1200px; }
        .gallery-card {
          min-width: 0;
          position: relative;
          overflow: hidden;
          border-radius: 17px;
          background: #deded7;
          box-shadow: 0 8px 22px rgba(30,30,25,.07);
          animation: cardEnter .7s both;
          animation-delay: calc(var(--card-index) * 65ms);
          transform: perspective(900px) rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg));
          transition: transform .2s ease, box-shadow .35s;
        }
        .gallery-card:hover { box-shadow: 0 22px 42px rgba(30,30,25,.17); z-index: 2; }
        .card-0,.card-2,.card-4 { grid-row: span 3; }
        .card-1,.card-3,.card-5 { grid-row: span 2; }
        .image-open { width: 100%; height: 100%; padding: 0; border: 0; position: relative; display: block; text-align: left; background: transparent; overflow: hidden; }
        .image-open img { width: 100%; height: 100%; position: absolute; inset: 0; object-fit: cover; transition: transform .85s cubic-bezier(.2,.75,.25,1), filter .5s; }
        .gallery-card:hover .image-open img { transform: scale(1.1); filter: saturate(1.12); }
        .card-shade { position: absolute; inset: 0; background: linear-gradient(180deg,rgba(0,0,0,.35),transparent 34%,transparent 48%,rgba(0,0,0,.78)); transition: .35s; }
        .gallery-card:hover .card-shade { background: linear-gradient(180deg,rgba(0,0,0,.43),transparent 28%,rgba(0,0,0,.1) 50%,rgba(0,0,0,.86)); }
        .card-top { position: absolute; top: 15px; left: 15px; right: 15px; display: flex; align-items: center; justify-content: space-between; }
        .card-top span { max-width: 75%; padding: 7px 10px; overflow: hidden; border-radius: 7px; color: #262626; background: rgba(255,224,91,.96); font-size: 9px; font-weight: 900; text-overflow: ellipsis; white-space: nowrap; }
        .card-top b { color: white; font-family: var(--font-space); font-size: 11px; }
        .card-bottom { position: absolute; right: 17px; bottom: 18px; display: flex; align-items: center; justify-content: flex-end; color: white; }
        .card-bottom i { width: 36px; height: 36px; flex-shrink: 0; border-radius: 50%; display: grid; place-items: center; color: #222; background: var(--yellow); font-style: normal; transition: .3s; }
        .gallery-card:hover .card-bottom i { transform: rotate(45deg) scale(1.08); }
        .card-line { position: absolute; bottom: 0; left: 0; width: 0; height: 4px; background: var(--yellow); transition: width .45s; }
        .gallery-card:hover .card-line { width: 100%; }

        .skeleton { border-radius: 17px; background: linear-gradient(100deg,#e7e7e0 20%,#fafaf4 40%,#e7e7e0 60%); background-size: 200% 100%; animation: shimmer 1.4s infinite; }
        .skeleton-0 { grid-row: span 3; }
        .skeleton-1 { grid-row: span 2; }
        .skeleton-2 { grid-row: span 3; }
        .empty-state { min-height: 330px; padding: 40px; border: 1px dashed #d5d5cd; border-radius: 20px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; background: rgba(255,255,255,.55); }
        .empty-state > div { width: 68px; height: 68px; border-radius: 22px; display: grid; place-items: center; color: #8d791f; background: #fff2b5; }
        .empty-state h3 { margin: 20px 0 7px; font-family: var(--font-space); font-size: 23px; }
        .empty-state p { margin: 0 0 20px; color: #858780; font-size: 12px; }

        .bottom-banner { min-height: 285px; position: relative; overflow: hidden; padding: 43px 55px; border-radius: 23px; display: flex; align-items: center; justify-content: space-between; gap: 25px; background: var(--yellow); }
        .banner-content { position: relative; z-index: 1; }
        .banner-content > span { font-size: 9px; font-weight: 900; letter-spacing: 2px; }
        .banner-content h2 { margin: 14px 0 10px; font-family: var(--font-space); font-size: clamp(35px,4vw,49px); line-height: 1; letter-spacing: -2px; }
        .banner-content h2 em { color: #6f5c16; font-style: normal; }
        .banner-content p { max-width: 380px; margin: 0; color: #62541f; font-size: 12px; line-height: 1.7; }
        .banner-orb { position: absolute; width: 350px; height: 350px; top: -160px; right: 20%; border: 1px solid rgba(255,255,255,.35); border-radius: 50%; }
        .banner-sparkle { position: absolute; right: 28%; top: 50%; color: rgba(255,255,255,.2); transform: translateY(-50%) rotate(-15deg); animation: slowSpin 25s linear infinite; }

        .gallery-footer { min-height: 100px; display: flex; align-items: center; justify-content: space-between; gap: 15px; color: #989991; font-size: 9px; font-weight: 800; letter-spacing: 1px; }
        .gallery-footer > div { display: flex; align-items: center; gap: 8px; color: #333; font-family: var(--font-space); font-size: 11px; }
        .gallery-footer > div svg { color: #a68d21; }

        /* ===== IMAGE VIEWER (fits any screen, close button always visible) ===== */
        .viewer-backdrop {
          position: fixed;
          /* Keep the site's main navigation visible; the viewer starts below it. */
          --gallery-viewer-top: 104px;
          z-index: 1200;
          top: var(--gallery-viewer-top);
          right: 0;
          bottom: 0;
          left: 0;
          width: 100%;
          height: calc(100vh - var(--gallery-viewer-top));
          height: calc(100dvh - var(--gallery-viewer-top));
          padding: 8px max(10px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          overscroll-behavior: contain;
          background: rgba(27,28,27,.95);
          backdrop-filter: blur(12px);
          animation: fadeIn .2s;
        }
        .viewer-content {
          position: relative;
          width: min(100%, 1100px);
          max-height: 100%;
          height: 100%;
          min-height: 0;
          display: flex;
          flex-direction: column;
        }
        .viewer-topbar {
          position: absolute;
          z-index: 4;
          top: 12px;
          left: 16px;
          right: 16px;
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 14px;
          margin: 0;
          color: white;
          pointer-events: none;
        }
        .viewer-topbar > * { pointer-events: auto; }
        .viewer-title { min-width: 0; }
        .viewer-topbar span { color: var(--yellow); font-size: 9px; font-weight: 900; letter-spacing: 1.6px; text-transform: uppercase; }
        .viewer-topbar h3 { margin: 5px 0 0; font-family: var(--font-space); font-size: 19px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .viewer-close {
          width: 44px;
          height: 44px;
          flex: 0 0 auto;
          border: 0;
          border-radius: 50%;
          display: grid;
          place-items: center;
          color: #1e1f1c;
          background: var(--yellow);
          box-shadow: 0 8px 22px rgba(0,0,0,.35);
          transition: .2s;
        }
        .viewer-close:hover { background: #fff; transform: rotate(90deg); }
        .viewer-image-wrap {
          flex: 1 1 auto;
          min-height: 0;
          height: 100%;
          position: relative;
          display: flex;
          justify-content: center;
          align-items: center;
          overflow: hidden;
          border-radius: 15px;
          background: #171818;
        }
        .viewer-image-wrap img { width: 100%; height: 100%; object-fit: contain; }
        .viewer-arrow { width: 46px; height: 46px; position: absolute; z-index: 2; top: 50%; border: 0; border-radius: 50%; display: grid; place-items: center; color: #222; background: var(--yellow); transform: translateY(-50%); transition: .2s; }
        .viewer-arrow:hover { transform: translateY(-50%) scale(1.1); }
        .viewer-prev { left: 18px; }
        .viewer-next { right: 18px; }
        .viewer-footer {
          position: absolute;
          z-index: 4;
          left: 16px;
          right: 16px;
          bottom: 10px;
          min-height: 24px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          color: rgba(255,255,255,.72);
          font-size: 9px;
          font-weight: 900;
          letter-spacing: 1px;
          pointer-events: none;
        }

        .toast { position: fixed; z-index: 150; right: 25px; bottom: 25px; min-height: 52px; padding: 0 17px; border: 1px solid #e9e9e1; border-radius: 13px; display: flex; align-items: center; gap: 11px; color: #333; background: white; box-shadow: 0 12px 35px rgba(0,0,0,.12); font-size: 11px; font-weight: 800; animation: toastIn .3s; }
        .toast > span { width: 27px; height: 27px; border-radius: 50%; display: grid; place-items: center; color: #333; background: var(--yellow); }
        .toast.error > span { color: white; background: #d64e42; }

        @keyframes revealUp { from { opacity: 0; transform: translateY(28px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes cardEnter { from { opacity: 0; transform: translateY(25px) scale(.97); } to { opacity: 1; } }
        @keyframes float { 0%,100% { transform: translate3d(var(--sticker-x,0px),var(--sticker-y,0px),30px) translateY(0); } 50% { transform: translate3d(var(--sticker-x,0px),var(--sticker-y,0px),30px) translateY(-10px); } }
        @keyframes badgeFloat { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
        @keyframes twinkle { 0%,100% { transform: scale(1) rotate(0deg); } 50% { transform: scale(1.25) rotate(18deg); } }
        @keyframes kenBurns { from { transform: scale(1); } to { transform: scale(1.1); } }
        @keyframes sheenSweep { 0%, 60% { transform: translateX(-140%); } 100% { transform: translateX(140%); } }
        @keyframes borderPulse { from { opacity: .4; } to { opacity: .9; } }
        @keyframes iconFloat { 0%,100% { transform: translateY(0) rotate(0); } 50% { transform: translateY(-4px) rotate(-3deg); } }
        @keyframes pulse { 0%,100% { box-shadow: 0 0 0 4px rgba(142,182,108,.15); } 50% { box-shadow: 0 0 0 8px rgba(142,182,108,.03); } }
        @keyframes ambientFloat { from { transform: translate3d(0,0,0) scale(1); } to { transform: translate3d(-35px,45px,0) scale(1.15); } }
        @keyframes orbit { to { transform: rotate(360deg); } }
        @keyframes slowSpin { to { transform: translateY(-50%) rotate(345deg); } }
        @keyframes shimmer { to { background-position: -200% 0; } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes toastIn { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }

        @media (min-width:1500px) {
          .gallery-page { padding-left: max(5.5%,calc((100% - 1450px)/2)); padding-right: max(5.5%,calc((100% - 1450px)/2)); }
        }

        @media (max-width:1100px) {
          .division-card { width: min(300px,48vw); transform: translateX(calc(-50% + var(--division-offset) * 150px)) scale(var(--division-scale)) rotateY(calc(var(--division-offset) * -8deg)); }
          .division-stage { height: 300px; }
          .division-card { height: 250px; }

          .gallery-page { padding-left: 4%; padding-right: 4%; }
          .hero-section { gap: 5%; padding-top: 16px; }
          .hero-image-frame { height: 380px; }
          .stats-section { grid-template-columns: repeat(2,1fr); margin-bottom: 85px; }
          .masonry-grid { gap: 13px; }
        }

        @media (max-width:760px) {
          .viewer-backdrop { --gallery-viewer-top: 82px; }
          .gallery-header { min-height: 70px; }
          .header-right { gap: 10px; }
          .live-indicator { display: none; }
          .hero-section { grid-template-columns: 1fr; gap: 40px; padding: 18px 0 55px; }
          .hero-copy h1 { font-size: clamp(45px,10vw,67px); letter-spacing: -2.5px; }
          .hero-index { margin-top: 38px; }
          .hero-image-frame { height: 360px; transform: none; }
          .floating-sticker { left: 12px; bottom: 18px; }
          .stats-section { gap: 10px; margin-bottom: 75px; }
          .stat-card { min-height: 95px; padding: 12px; gap: 9px; }
          .stat-icon { width: 36px; height: 36px; }
          .stat-card span { font-size: 8px; }
          .stat-card strong { font-size: 21px; }
          .section-heading { align-items: flex-start; }
          .collection-count { display: none; }
          .gallery-toolbar { align-items: stretch; }
          .search-box { width: 100%; }
          .masonry-grid { grid-template-columns: repeat(2,minmax(0,1fr)); grid-auto-rows: 125px; gap: 11px; }
          .card-0,.card-2,.card-4 { grid-row: span 3; }
          .card-1,.card-3,.card-5 { grid-row: span 2; }
          .card-bottom { right: 12px; bottom: 13px; }
          .card-bottom i { width: 29px; height: 29px; }
          .bottom-banner { min-height: 300px; padding: 30px; flex-direction: column; align-items: flex-start; justify-content: center; }
          .gallery-footer { min-height: 90px; flex-wrap: wrap; justify-content: center; text-align: center; padding: 20px 0; }
          .gallery-footer > span { width: 100%; }
        }

        @media (max-width:480px) {
          .viewer-backdrop { --gallery-viewer-top: 72px; }
          .gallery-page { padding-left: 17px; padding-right: 17px; }
          .brand-name { font-size: 11px; }
          .brand-subtitle { font-size: 8px; }
          .brand-icon { width: 38px; height: 38px; }
          .gallery-header { min-height: 64px; }
          .hero-section { padding-top: 12px; }
          .hero-copy > p { font-size: 13px; }
          .hero-image-frame { height: 290px; border-radius: 18px; }
          .hero-bottom { left: 17px; right: 17px; bottom: 18px; }
          .hero-bottom h3 { font-size: 18px; }
          .floating-sticker { padding: 10px 12px; }
          .floating-sticker > div { width: 32px; height: 32px; }
          .stats-section { gap: 8px; }
          .stat-card { min-height: 84px; padding: 9px; border-radius: 12px; }
          .stat-icon { width: 30px; height: 30px; border-radius: 9px; }
          .stat-icon svg { width: 16px; height: 16px; }
          .stat-card span { font-size: 7px; letter-spacing: .5px; }
          .stat-card strong { margin-top: 5px; font-size: 18px; }
          .stat-arrow { display: none; }
          .section-heading h2 { font-size: 35px; }
          .section-heading p { font-size: 11px; }
          .masonry-grid { grid-auto-rows: 100px; gap: 8px; }
          .card-top { top: 10px; left: 9px; right: 9px; }
          .card-top span { padding: 6px 7px; font-size: 7px; }
          .card-top b { font-size: 9px; }
          .card-bottom i { width: 25px; height: 25px; }
          .card-bottom i svg { width: 15px; }
          .bottom-banner { padding: 25px 20px; }
          .banner-content h2 { font-size: 38px; }
          .viewer-backdrop { padding: 6px 8px max(6px, env(safe-area-inset-bottom)); }
          .viewer-topbar { top: 8px; left: 10px; right: 10px; margin: 0; }
          .viewer-topbar h3 { font-size: 16px; }
          .viewer-close { width: 40px; height: 40px; }
          .viewer-arrow { width: 36px; height: 36px; }
          .viewer-prev { left: 8px; }
          .viewer-next { right: 8px; }
          .viewer-footer { left: 10px; right: 10px; bottom: 7px; min-height: 20px; font-size: 7px; }
          .toast { left: 15px; right: 15px; bottom: 15px; }
        }

        /* Short screens / phones in landscape */
        @media (max-height:520px) {
          .viewer-topbar { margin-bottom: 6px; }
          .viewer-topbar h3 { display: none; }
          .viewer-footer { min-height: 20px; }
          .viewer-close { width: 38px; height: 38px; }
        }

        @media (hover:none) {
          .gallery-card, .hero-image-frame { transform: none !important; }
        }

        @media (max-width: 600px) {
          .division-explorer { margin: 30px -2px 28px; padding: 25px 12px 20px; border-radius: 19px; }
          .division-heading { padding: 0 7px; }
          .division-heading p { max-width: 245px; font-size: 10px; line-height: 1.6; }
          .division-counter strong { font-size: 23px; }
          .division-stage { height: 255px; }
          .division-card { width: min(245px,66vw); height: 220px; transform: translateX(calc(-50% + var(--division-offset) * 105px)) scale(var(--division-scale)) rotateY(calc(var(--division-offset) * -7deg)); }
          .division-card-copy strong { font-size: 17px; }
          .division-card-copy { left: 15px; bottom: 15px; }
          .division-card-open { right: 13px; bottom: 15px; width: 32px; height: 32px; }
          .division-picker { gap: 7px; }
          .division-pill { min-height: 37px; padding: 0 9px; gap: 6px; border-radius: 10px; }
          .division-pill-name { font-size: 9px; }
          .division-pill-count { font-size: 8px; }
          .toolbar-label { font-size: 8px; }
        }

        @media (prefers-reduced-motion:reduce) {
          *,*::before,*::after {
            animation-duration: .01ms !important;
            animation-iteration-count: 1 !important;
            scroll-behavior: auto !important;
            transition-duration: .01ms !important;
          }
        }
      `}</style>
    </main>
  );
}